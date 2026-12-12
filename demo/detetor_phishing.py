#!/usr/bin/env python3
"""
detetor_phishing.py — Analisador heurístico (defensivo) de emails e URLs.

Lê um email no formato .eml (RFC 5322) ou um URL isolado e aponta os sinais
de phishing encontrados, atribuindo uma pontuação de risco de 0 a 100.

Uso:
    python detetor_phishing.py amostras/01_banco_phishing.eml
    python detetor_phishing.py --url "http://bancoaurora-verificacao.xyz/login"
    python detetor_phishing.py amostras/*.eml --json

Apenas biblioteca-padrão do Python 3.9+. Não abre links, não descarrega nada
e não envia nada: analisa apenas o texto.

Projeto académico — Segurança Informática, IADE – Universidade Europeia.
"""
from __future__ import annotations

import argparse
import email
import ipaddress
import json
import re
import sys
from dataclasses import dataclass, field, asdict
from email import policy
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

# --------------------------------------------------------------------------
# Configuração
# --------------------------------------------------------------------------

# Domínios legítimos de referência (entidades FICTÍCIAS usadas nas amostras).
# Numa utilização real, esta lista conteria os domínios oficiais das
# entidades que se pretende proteger (banco, correios, universidade...).
DOMINIOS_CONFIAVEIS = {
    "bancoaurora.pt": "Banco Aurora",
    "expressopostal.pt": "Expresso Postal",
    "nuvemdrive.com": "NuvemDrive",
    "univ-exemplo.pt": "Universidade Exemplo",
    "lojasol.pt": "LojaSol",
}

ENCURTADORES = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "ow.ly",
                "cutt.ly", "rebrand.ly", "shorturl.at", "rb.gy"}

TLDS_SUSPEITOS = {"xyz", "top", "click", "zip", "mov", "icu", "buzz", "rest",
                  "cfd", "sbs", "gq", "tk", "ml", "cf", "ga", "live", "info"}

EXTENSOES_PERIGOSAS = {".exe", ".scr", ".js", ".vbs", ".bat", ".cmd", ".jar",
                       ".msi", ".ps1", ".hta", ".iso", ".img", ".lnk",
                       ".docm", ".xlsm", ".pptm", ".html", ".htm", ".zip",
                       ".rar", ".7z"}

URGENCIA = [
    r"\burgente\b", r"\bimediatamente\b", r"24 ?horas", r"48 ?horas",
    r"\bbloquead[ao]s?\b", r"\bsuspens[ao]s?\b", r"\bexpira(r|do|da)?\b",
    r"último aviso", r"ultimo aviso", r"ação imediata", r"acao imediata",
    r"será eliminad[ao]", r"sera eliminad[ao]", r"\bmulta\b",
    r"atividade suspeita", r"acesso não autorizado", r"hoje mesmo",
    r"\burgent\b", r"\bimmediately\b", r"account (will be )?(suspended|locked)",
]

PEDIDO_DADOS = [
    r"palavra[- ]passe", r"\bpassword\b", r"\bpin\b", r"código de seguran",
    r"codigo de seguran", r"\bcvv\b", r"número do cartão", r"numero do cartao",
    r"dados bancários", r"dados bancarios", r"confirm(e|ar) (os )?(seus )?dados",
    r"atualiz(e|ar) (os )?(seus )?dados", r"verifi(que|car) (a )?(sua )?conta",
    r"código (que )?(recebeu|enviado) por sms", r"\biban\b",
    r"credenciais", r"inicie sessão", r"inicie sessao",
]

SAUDACAO_GENERICA = [r"caro cliente", r"estimado cliente", r"prezado cliente",
                     r"caro utilizador", r"caro\(a\) cliente", r"dear customer",
                     r"exmo\.? cliente"]

# Pesos de cada sinal (somados e limitados a 100)
PESOS = {
    "autenticacao_falhou": 25,
    "nome_vs_dominio": 20,
    "reply_to_diferente": 15,
    "dominio_semelhante": 25,
    "link_texto_diferente": 20,
    "url_ip": 20,
    "url_encurtador": 10,
    "url_punycode": 15,
    "url_arroba": 15,
    "url_tld_suspeito": 10,
    "url_sem_https": 5,
    "url_subdominios": 10,
    "anexo_perigoso": 25,
    "urgencia": 10,
    "pedido_dados": 15,
    "saudacao_generica": 5,
}

LIMIAR_ALTO = 50
LIMIAR_MEDIO = 25


# --------------------------------------------------------------------------
# Estruturas
# --------------------------------------------------------------------------

@dataclass
class Sinal:
    codigo: str
    descricao: str
    evidencia: str
    peso: int


@dataclass
class Relatorio:
    alvo: str
    pontuacao: int = 0
    nivel: str = "BAIXO"
    sinais: list[Sinal] = field(default_factory=list)

    def adicionar(self, codigo: str, descricao: str, evidencia: str) -> None:
        # Cada tipo de sinal conta uma única vez para a pontuação
        if any(s.codigo == codigo for s in self.sinais):
            return
        self.sinais.append(Sinal(codigo, descricao, evidencia[:140], PESOS[codigo]))

    def fechar(self) -> "Relatorio":
        self.pontuacao = min(100, sum(s.peso for s in self.sinais))
        if self.pontuacao >= LIMIAR_ALTO:
            self.nivel = "ALTO"
        elif self.pontuacao >= LIMIAR_MEDIO:
            self.nivel = "MÉDIO"
        else:
            self.nivel = "BAIXO"
        return self


# --------------------------------------------------------------------------
# Utilitários
# --------------------------------------------------------------------------

class _ExtratorLinks(HTMLParser):
    """Extrai pares (texto visível, href) de um corpo HTML."""

    def __init__(self) -> None:
        super().__init__()
        self.links: list[tuple[str, str]] = []
        self._href: str | None = None
        self._texto: list[str] = []
        self.texto_total: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self._href = dict(attrs).get("href", "") or ""
            self._texto = []

    def handle_endtag(self, tag):
        if tag == "a" and self._href is not None:
            self.links.append(("".join(self._texto).strip(), self._href))
            self._href = None

    def handle_data(self, data):
        self.texto_total.append(data)
        if self._href is not None:
            self._texto.append(data)


def dominio_registavel(host: str) -> str:
    """Aproximação simples do domínio registável (últimos 2 rótulos)."""
    host = host.lower().strip(".")
    partes = host.split(".")
    # tratar sufixos de 2 níveis comuns (ex.: com.pt, gov.pt, co.uk)
    if len(partes) >= 3 and partes[-2] in {"com", "gov", "org", "edu", "co", "net"}:
        return ".".join(partes[-3:])
    return ".".join(partes[-2:]) if len(partes) >= 2 else host


def levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    anterior = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        atual = [i]
        for j, cb in enumerate(b, 1):
            atual.append(min(anterior[j] + 1, atual[j - 1] + 1,
                             anterior[j - 1] + (ca != cb)))
        anterior = atual
    return anterior[-1]


_HOMOGLIFOS = str.maketrans({"0": "o", "1": "l", "3": "e", "4": "a",
                             "5": "s", "7": "t", "@": "a"})


def parece_imitacao(dominio: str) -> str | None:
    """Devolve o domínio legítimo imitado, se `dominio` for uma imitação."""
    dominio = dominio.lower()
    if dominio in DOMINIOS_CONFIAVEIS:
        return None
    nome = dominio.rsplit(".", 1)[0]
    # normalizar: homóglifos, "rn"→"m" e remover hífenes (expresso-postal → expressopostal)
    nome_norm = nome.translate(_HOMOGLIFOS).replace("rn", "m").replace("-", "")
    for legit in DOMINIOS_CONFIAVEIS:
        base = legit.rsplit(".", 1)[0].replace("-", "")
        # 1) marca contida noutro domínio: bancoaurora-seguranca.xyz
        if base in nome_norm and dominio != legit:
            return legit
        # 2) erro tipográfico / homóglifo: bancoaur0ra.pt, banccaurora.pt
        if levenshtein(nome_norm, base) <= 2 and len(base) >= 6:
            return legit
    return None


def _host_de(url: str) -> str:
    try:
        return (urlparse(url if "://" in url else "http://" + url).hostname or "").lower()
    except ValueError:
        return ""


# --------------------------------------------------------------------------
# Análise de URLs
# --------------------------------------------------------------------------

def analisar_url(url: str, rel: Relatorio) -> None:
    url = url.strip()
    if not url or url.startswith(("mailto:", "tel:", "#")):
        return
    parsed = urlparse(url if "://" in url else "http://" + url)
    host = (parsed.hostname or "").lower()
    if not host:
        return

    try:
        ipaddress.ip_address(host)
        rel.adicionar("url_ip", "Link aponta para um endereço IP em vez de um nome", url)
    except ValueError:
        pass

    if "@" in parsed.netloc:
        rel.adicionar("url_arroba", "URL contém '@' (o browser ignora o que vem antes)", url)

    if "xn--" in host:
        rel.adicionar("url_punycode", "Domínio em punycode (possível homóglifo)", host)

    reg = dominio_registavel(host)
    if reg in ENCURTADORES:
        rel.adicionar("url_encurtador", "Link encurtado esconde o destino real", url)

    tld = host.rsplit(".", 1)[-1]
    if tld in TLDS_SUSPEITOS:
        rel.adicionar("url_tld_suspeito", f"Domínio de topo pouco usual (.{tld})", host)

    if parsed.scheme == "http":
        rel.adicionar("url_sem_https", "Ligação sem HTTPS", url)

    if host.count(".") >= 4:
        rel.adicionar("url_subdominios", "Excesso de subdomínios para disfarçar o domínio real", host)

    imitado = parece_imitacao(reg)
    if imitado:
        rel.adicionar("dominio_semelhante",
                      f"Domínio '{reg}' imita '{imitado}' ({DOMINIOS_CONFIAVEIS[imitado]})", url)
    elif reg not in DOMINIOS_CONFIAVEIS:
        # marca legítima escondida nos subdomínios: bancoaurora.pt.login.mau.info
        prefixo = host[: -len(reg)] if host.endswith(reg) else host
        for legit in DOMINIOS_CONFIAVEIS:
            if legit.rsplit(".", 1)[0] in prefixo:
                rel.adicionar("dominio_semelhante",
                              f"Marca '{legit}' usada como subdomínio de '{reg}'", url)
                break


# --------------------------------------------------------------------------
# Análise de emails
# --------------------------------------------------------------------------

def _texto_e_links(msg) -> tuple[str, list[tuple[str, str]], list[str]]:
    texto: list[str] = []
    links: list[tuple[str, str]] = []
    anexos: list[str] = []
    for parte in msg.walk():
        if parte.is_multipart():
            continue
        nome = parte.get_filename()
        if nome:
            anexos.append(nome)
            continue
        ctype = parte.get_content_type()
        try:
            conteudo = parte.get_content()
        except (LookupError, KeyError):
            conteudo = parte.get_payload(decode=True) or b""
            conteudo = conteudo.decode("utf-8", "replace")
        if ctype == "text/html":
            p = _ExtratorLinks()
            p.feed(conteudo)
            links.extend(p.links)
            texto.append(" ".join(p.texto_total))
        elif ctype == "text/plain":
            texto.append(conteudo)
            for u in re.findall(r"https?://[^\s<>\"')]+", conteudo):
                links.append((u, u))
    return "\n".join(texto), links, anexos


def analisar_email(caminho: Path) -> Relatorio:
    with open(caminho, "rb") as f:
        msg = email.message_from_binary_file(f, policy=policy.default)

    rel = Relatorio(alvo=str(caminho.name))

    remetente = msg.get("From", "")
    nome_exib, endereco = email.utils.parseaddr(remetente)
    dom_remetente = endereco.split("@")[-1].lower() if "@" in endereco else ""

    # 1) Autenticação SPF / DKIM / DMARC (cabeçalho do servidor recetor)
    auth = " ".join(msg.get_all("Authentication-Results", []) or []).lower()
    falhas = re.findall(r"\b(spf|dkim|dmarc)=(fail|softfail|none|permerror)", auth)
    if falhas:
        rel.adicionar("autenticacao_falhou",
                      "Falha na autenticação do remetente (SPF/DKIM/DMARC)",
                      ", ".join(f"{a}={b}" for a, b in falhas))

    # 2) Nome apresentado diz ser uma entidade, mas o domínio não é o dela
    for legit, marca in DOMINIOS_CONFIAVEIS.items():
        if marca.lower() in nome_exib.lower() and dominio_registavel(dom_remetente) != legit:
            rel.adicionar("nome_vs_dominio",
                          f"Nome '{nome_exib}' não corresponde ao domínio '{dom_remetente}'",
                          remetente)
    imitado = parece_imitacao(dominio_registavel(dom_remetente)) if dom_remetente else None
    if imitado:
        rel.adicionar("dominio_semelhante",
                      f"Remetente usa '{dom_remetente}', semelhante a '{imitado}'", remetente)

    # 3) Reply-To diferente do remetente
    _, reply = email.utils.parseaddr(msg.get("Reply-To", ""))
    if reply and "@" in reply:
        dom_reply = reply.split("@")[-1].lower()
        if dominio_registavel(dom_reply) != dominio_registavel(dom_remetente):
            rel.adicionar("reply_to_diferente",
                          "Respostas são desviadas para outro domínio (Reply-To)", reply)

    # 4) Corpo: texto, links e anexos
    texto, links, anexos = _texto_e_links(msg)
    assunto = str(msg.get("Subject", ""))
    tudo = f"{assunto}\n{texto}".lower()

    for padrao in URGENCIA:
        m = re.search(padrao, tudo)
        if m:
            rel.adicionar("urgencia", "Linguagem de urgência ou ameaça", m.group(0))
            break
    for padrao in PEDIDO_DADOS:
        m = re.search(padrao, tudo)
        if m:
            rel.adicionar("pedido_dados", "Pede dados sensíveis ou credenciais", m.group(0))
            break
    for padrao in SAUDACAO_GENERICA:
        m = re.search(padrao, tudo)
        if m:
            rel.adicionar("saudacao_generica", "Saudação genérica (não usa o nome)", m.group(0))
            break

    for texto_link, href in links:
        analisar_url(href, rel)
        # texto do link parece um URL/domínio, mas o destino é outro
        if re.search(r"[a-z0-9-]+\.[a-z]{2,}", texto_link.lower()):
            h_txt, h_href = _host_de(texto_link), _host_de(href)
            if h_txt and h_href and dominio_registavel(h_txt) != dominio_registavel(h_href):
                rel.adicionar("link_texto_diferente",
                              "O texto do link mostra um endereço e o destino é outro",
                              f"mostra '{h_txt}' → leva a '{h_href}'")

    for nome in anexos:
        baixo = nome.lower()
        sufixos = Path(baixo).suffixes
        if any(baixo.endswith(ext) for ext in EXTENSOES_PERIGOSAS) or len(sufixos) >= 2 and sufixos[-1] in EXTENSOES_PERIGOSAS:
            rel.adicionar("anexo_perigoso", "Anexo com extensão perigosa", nome)

    return rel.fechar()


def analisar_url_isolado(url: str) -> Relatorio:
    rel = Relatorio(alvo=url)
    analisar_url(url, rel)
    return rel.fechar()


# --------------------------------------------------------------------------
# Saída
# --------------------------------------------------------------------------

CORES = {"ALTO": "\033[91m", "MÉDIO": "\033[93m", "BAIXO": "\033[92m"}
RESET = "\033[0m"


def imprimir(rel: Relatorio, cor: bool = True) -> None:
    c = CORES[rel.nivel] if cor else ""
    r = RESET if cor else ""
    print(f"\n=== {rel.alvo} ===")
    print(f"Risco: {c}{rel.nivel}{r}  (pontuação {rel.pontuacao}/100)")
    if not rel.sinais:
        print("  Nenhum sinal de phishing encontrado.")
    for s in sorted(rel.sinais, key=lambda s: -s.peso):
        print(f"  [+{s.peso:>2}] {s.descricao}")
        print(f"         ↳ {s.evidencia}")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Analisador heurístico de phishing (defensivo).")
    ap.add_argument("ficheiros", nargs="*", help="ficheiros .eml a analisar")
    ap.add_argument("--url", action="append", default=[], help="analisar um URL isolado")
    ap.add_argument("--json", action="store_true", help="saída em JSON")
    ap.add_argument("--sem-cor", action="store_true", help="desativar cores no terminal")
    args = ap.parse_args(argv)

    if not args.ficheiros and not args.url:
        ap.print_help()
        return 1

    relatorios = [analisar_email(Path(f)) for f in args.ficheiros]
    relatorios += [analisar_url_isolado(u) for u in args.url]

    if args.json:
        print(json.dumps([asdict(r) for r in relatorios], ensure_ascii=False, indent=2))
    else:
        for r in relatorios:
            imprimir(r, cor=not args.sem_cor and sys.stdout.isatty())
    return 0


if __name__ == "__main__":
    sys.exit(main())
