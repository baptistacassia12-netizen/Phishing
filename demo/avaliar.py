#!/usr/bin/env python3
"""
avaliar.py — Executa o detetor sobre o conjunto de teste e calcula métricas.

Gera em ../resultados/:
  - log_analises.jsonl      registo (log) de cada análise, uma linha JSON por amostra
  - resultados_emails.csv   pontuação, nível e sinais de cada email
  - resultados_urls.csv     idem para a lista de URLs
  - metricas.md             matriz de confusão e métricas para cada limiar
  - grafico_pontuacoes.png  pontuação de cada email face aos limiares
  - grafico_limiares.png    precisão / sensibilidade / F1 em função do limiar
  - grafico_sinais.png      frequência de cada sinal em phishing vs legítimos

Classe real: prefixo do nome do ficheiro (L = legítimo, P = phishing).
"""
from __future__ import annotations

import csv
import json
from collections import Counter
from dataclasses import asdict
from datetime import datetime, timezone
from pathlib import Path

import detetor_phishing as dp

AQUI = Path(__file__).parent
AMOSTRAS = AQUI / "amostras"
SAIDA = AQUI.parent / "resultados"


def metricas(reais: list[bool], pontuacoes: list[int], limiar: int) -> dict:
    vp = sum(r and p >= limiar for r, p in zip(reais, pontuacoes))
    fp = sum((not r) and p >= limiar for r, p in zip(reais, pontuacoes))
    fn = sum(r and p < limiar for r, p in zip(reais, pontuacoes))
    vn = sum((not r) and p < limiar for r, p in zip(reais, pontuacoes))
    prec = vp / (vp + fp) if vp + fp else 0.0
    sens = vp / (vp + fn) if vp + fn else 0.0
    f1 = 2 * prec * sens / (prec + sens) if prec + sens else 0.0
    exat = (vp + vn) / len(reais)
    return dict(limiar=limiar, VP=vp, FP=fp, FN=fn, VN=vn,
                precisao=prec, sensibilidade=sens, f1=f1, exatidao=exat)


def main() -> None:
    SAIDA.mkdir(exist_ok=True)
    agora = datetime.now(timezone.utc).isoformat(timespec="seconds")

    # ---------------- emails
    ficheiros = sorted(AMOSTRAS.glob("*.eml"))
    rel_emails = [dp.analisar_email(f) for f in ficheiros]
    reais = [f.name.startswith("P") for f in ficheiros]
    pont = [r.pontuacao for r in rel_emails]

    with open(SAIDA / "log_analises.jsonl", "w", encoding="utf-8") as log:
        for f, r, real in zip(ficheiros, rel_emails, reais):
            entrada = {"timestamp": agora, "tipo": "email", "classe_real":
                       "phishing" if real else "legitimo", **asdict(r)}
            log.write(json.dumps(entrada, ensure_ascii=False) + "\n")

    with open(SAIDA / "resultados_emails.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["amostra", "classe_real", "pontuacao", "nivel", "decisao_limiar_50", "sinais"])
        for f, r, real in zip(ficheiros, rel_emails, reais):
            decisao = "phishing" if r.pontuacao >= dp.LIMIAR_ALTO else "legitimo"
            w.writerow([f.stem, "phishing" if real else "legitimo", r.pontuacao, r.nivel,
                        decisao, "; ".join(s.codigo for s in r.sinais)])

    # ---------------- URLs
    rel_urls, reais_url = [], []
    with open(AMOSTRAS / "urls_teste.csv", encoding="utf-8") as fh:
        linhas = list(csv.DictReader(fh))
    with open(SAIDA / "resultados_urls.csv", "w", newline="", encoding="utf-8") as fh, \
         open(SAIDA / "log_analises.jsonl", "a", encoding="utf-8") as log:
        w = csv.writer(fh)
        w.writerow(["url", "classe_real", "tecnica", "pontuacao", "nivel", "sinais"])
        for ln in linhas:
            r = dp.analisar_url_isolado(ln["url"])
            rel_urls.append(r)
            reais_url.append(ln["classe"] == "phishing")
            w.writerow([ln["url"], ln["classe"], ln["tecnica"], r.pontuacao, r.nivel,
                        "; ".join(s.codigo for s in r.sinais)])
            log.write(json.dumps({"timestamp": agora, "tipo": "url", "classe_real": ln["classe"],
                                  **asdict(r)}, ensure_ascii=False) + "\n")
    pont_url = [r.pontuacao for r in rel_urls]

    # ---------------- métricas
    limiares = [10, 15, 20, 25, 30, 40, 50, 60, 70, 80]
    m_emails = [metricas(reais, pont, l) for l in limiares]
    m_urls = [metricas(reais_url, pont_url, l) for l in [10, 15, 20, 25]]

    def tabela(ms):
        linhas = ["| Limiar | VP | FP | FN | VN | Precisão | Sensibilidade | F1 | Exatidão |",
                  "|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
        for m in ms:
            linhas.append(f"| {m['limiar']} | {m['VP']} | {m['FP']} | {m['FN']} | {m['VN']} | "
                          f"{m['precisao']:.2f} | {m['sensibilidade']:.2f} | {m['f1']:.2f} | {m['exatidao']:.2f} |")
        return "\n".join(linhas)

    md = [f"# Métricas de avaliação\n\nGerado em {agora}.\n",
          f"## Emails ({len(ficheiros)} amostras: {sum(reais)} phishing, {len(reais)-sum(reais)} legítimos)\n",
          tabela(m_emails),
          f"\n## URLs ({len(linhas)} amostras: {sum(reais_url)} phishing, {len(reais_url)-sum(reais_url)} legítimos)\n",
          tabela(m_urls), "\n## Erros com o limiar de decisão (50)\n"]
    for f, p, real in zip(ficheiros, pont, reais):
        if real and p < dp.LIMIAR_ALTO:
            md.append(f"- **Falso negativo:** {f.stem} (pontuação {p})")
        if not real and p >= dp.LIMIAR_ALTO:
            md.append(f"- **Falso positivo:** {f.stem} (pontuação {p})")
    # ---------------- ablação: retirar uma camada de cada vez
    camadas = {
        "① Cabeçalhos e autenticação": {"autenticacao_falhou", "nome_vs_dominio", "reply_to_diferente"},
        "② Domínios semelhantes": {"dominio_semelhante"},
        "③ Links / URLs": {"url_ip", "url_encurtador", "url_punycode", "url_arroba", "url_tld_suspeito",
                           "url_sem_https", "url_subdominios", "link_texto_diferente"},
        "④ Conteúdo e anexos": {"urgencia", "pedido_dados", "saudacao_generica", "anexo_perigoso"},
    }
    md.append("\n## Ablação por camada (limiar 50)\n")
    md.append("Pontuação recalculada sem os sinais de cada camada, para medir o seu contributo.\n")
    md.append("| Camada removida | VP | FN | FP | Sensibilidade | Pontuação média (phishing) |")
    md.append("|---|---:|---:|---:|---:|---:|")
    base = metricas(reais, pont, dp.LIMIAR_ALTO)
    md.append(f"| (nenhuma — sistema completo) | {base['VP']} | {base['FN']} | {base['FP']} | "
              f"{base['sensibilidade']:.2f} | {sum(p for p, r in zip(pont, reais) if r)/sum(reais):.1f} |")
    for nome, cods in camadas.items():
        p2 = [min(100, sum(s.peso for s in r.sinais if s.codigo not in cods)) for r in rel_emails]
        m = metricas(reais, p2, dp.LIMIAR_ALTO)
        media = sum(p for p, r in zip(p2, reais) if r) / sum(reais)
        md.append(f"| {nome} | {m['VP']} | {m['FN']} | {m['FP']} | {m['sensibilidade']:.2f} | {media:.1f} |")
    so = {}
    for nome, cods in camadas.items():
        p3 = [min(100, sum(s.peso for s in r.sinais if s.codigo in cods)) for r in rel_emails]
        so[nome] = metricas(reais, p3, dp.LIMIAR_ALTO)
    md.append("\n| Só uma camada ativa | VP | FN | FP | Sensibilidade |")
    md.append("|---|---:|---:|---:|---:|")
    for nome, m in so.items():
        md.append(f"| {nome} | {m['VP']} | {m['FN']} | {m['FP']} | {m['sensibilidade']:.2f} |")

    md.append("\n## Emails em zona de revisão (MÉDIO, 25–49)\n")
    for f, r in zip(ficheiros, rel_emails):
        if r.nivel == "MÉDIO":
            md.append(f"- {f.stem} (pontuação {r.pontuacao})")
    (SAIDA / "metricas.md").write_text("\n".join(md) + "\n", encoding="utf-8")

    # ---------------- gráficos
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10,
                         "axes.spines.top": False, "axes.spines.right": False})
    AZUL, VERM, CINZ = "#2a6f97", "#c0392b", "#6b7280"

    # 1) pontuação por email
    fig, ax = plt.subplots(figsize=(10, 4.6))
    nomes = [f.stem.split("_", 1)[0] for f in ficheiros]
    ax.bar(nomes, pont, color=[VERM if r else AZUL for r in reais])
    ax.axhline(dp.LIMIAR_ALTO, color="#111", lw=1, ls="--")
    ax.axhline(dp.LIMIAR_MEDIO, color=CINZ, lw=1, ls=":")
    ax.text(len(nomes) - 0.5, dp.LIMIAR_ALTO + 2, "limiar ALTO (50)", ha="right", fontsize=9)
    ax.text(len(nomes) - 0.5, dp.LIMIAR_MEDIO + 2, "limiar MÉDIO (25)", ha="right", fontsize=9, color=CINZ)
    ax.set_ylim(0, 110)
    ax.set_ylabel("Pontuação de risco (0–100)")
    ax.set_title("Pontuação atribuída a cada email do conjunto de teste", loc="left", fontweight="bold")
    from matplotlib.patches import Patch
    ax.legend(handles=[Patch(color=AZUL, label="Legítimo"), Patch(color=VERM, label="Phishing")],
              frameon=False, loc="upper left")
    fig.tight_layout()
    fig.savefig(SAIDA / "grafico_pontuacoes.png", dpi=200)
    plt.close(fig)

    # 2) métricas vs limiar
    fig, ax = plt.subplots(figsize=(7.5, 4.2))
    ax.plot(limiares, [m["precisao"] for m in m_emails], marker="o", color=AZUL, label="Precisão")
    ax.plot(limiares, [m["sensibilidade"] for m in m_emails], marker="s", color=VERM, label="Sensibilidade (recall)")
    ax.plot(limiares, [m["f1"] for m in m_emails], marker="^", color="#111", label="F1")
    ax.axvline(dp.LIMIAR_ALTO, color=CINZ, ls="--", lw=1)
    ax.set_xlabel("Limiar de decisão (pontuação)")
    ax.set_ylim(0, 1.05)
    ax.set_title("Compromisso entre falsos positivos e falsos negativos", loc="left", fontweight="bold")
    ax.legend(frameon=False, loc="lower left")
    fig.tight_layout()
    fig.savefig(SAIDA / "grafico_limiares.png", dpi=200)
    plt.close(fig)

    # 3) frequência de sinais
    c_p = Counter(s.codigo for r, real in zip(rel_emails, reais) if real for s in r.sinais)
    c_l = Counter(s.codigo for r, real in zip(rel_emails, reais) if not real for s in r.sinais)
    codigos = sorted(set(c_p) | set(c_l), key=lambda c: (c_p[c] + c_l[c]))
    fig, ax = plt.subplots(figsize=(8, 5))
    y = range(len(codigos))
    ax.barh([i + 0.2 for i in y], [c_p[c] for c in codigos], height=0.4, color=VERM, label="Phishing")
    ax.barh([i - 0.2 for i in y], [c_l[c] for c in codigos], height=0.4, color=AZUL, label="Legítimo")
    ax.set_yticks(list(y), codigos)
    ax.set_xlabel("N.º de emails em que o sinal foi detetado")
    ax.set_title("Sinais detetados por classe", loc="left", fontweight="bold")
    ax.legend(frameon=False, loc="lower right")
    fig.tight_layout()
    fig.savefig(SAIDA / "grafico_sinais.png", dpi=200)
    plt.close(fig)

    print((SAIDA / "metricas.md").read_text(encoding="utf-8"))


if __name__ == "__main__":
    main()
