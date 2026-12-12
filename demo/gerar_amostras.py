#!/usr/bin/env python3
"""
gerar_amostras.py — Gera o conjunto de teste (20 emails .eml FICTÍCIOS).

Todas as entidades (Banco Aurora, Expresso Postal, NuvemDrive, Universidade
Exemplo, LojaSol), pessoas, domínios e endereços IP são inventados para fins
didáticos. Os emails de phishing NÃO são enviados a ninguém: existem apenas
como ficheiros de teste para o detetor.

Convenção de nomes:  Lxx_*.eml = legítimo   |   Pxx_*.eml = phishing
"""
from __future__ import annotations

from email.message import EmailMessage
from pathlib import Path

PASTA = Path(__file__).parent / "amostras"

AUTH_OK = "mx.univ-exemplo.pt; spf=pass smtp.mailfrom={d}; dkim=pass header.d={d}; dmarc=pass header.from={d}"
AUTH_FAIL = "mx.univ-exemplo.pt; spf=fail smtp.mailfrom={d}; dkim=none; dmarc=fail header.from={d}"
AUTH_SOFT = "mx.univ-exemplo.pt; spf=softfail smtp.mailfrom={d}; dkim=none; dmarc=none"

HTML = """<html><body style="font-family:Arial">{corpo}</body></html>"""


def email_(nome, de, para, assunto, corpo_html=None, corpo_txt=None,
           auth=None, reply_to=None, anexos=(), data="Fri, 11 Dec 2026 09:14:00 +0000"):
    m = EmailMessage()
    m["From"] = de
    m["To"] = para
    m["Subject"] = assunto
    m["Date"] = data
    m["Message-ID"] = f"<{nome}@amostra.local>"
    if reply_to:
        m["Reply-To"] = reply_to
    if auth:
        dominio = de.split("@")[-1].strip(">")
        m["Authentication-Results"] = auth.format(d=dominio)
    m["X-Projeto"] = "Amostra ficticia - Seguranca Informatica IADE"
    m.set_content(corpo_txt or "Este email requer um cliente com suporte HTML.")
    if corpo_html:
        m.add_alternative(HTML.format(corpo=corpo_html), subtype="html")
    for nome_anexo, conteudo in anexos:
        m.add_attachment(conteudo.encode(), maintype="application",
                         subtype="octet-stream", filename=nome_anexo)
    (PASTA / f"{nome}.eml").write_bytes(bytes(m))


def main():
    PASTA.mkdir(exist_ok=True)
    for f in PASTA.glob("*.eml"):
        f.unlink()

    # ------------------------------------------------------------------ LEGÍTIMOS
    email_("L01_banco_extrato",
           "Banco Aurora <extratos@bancoaurora.pt>", "ana.silva@mail.example",
           "O seu extrato de novembro está disponível",
           corpo_html="<p>Olá Ana Silva,</p><p>O extrato da conta terminada em 4821 já está disponível na "
                      "sua área de cliente. Por segurança, não incluímos links neste email: aceda a "
                      "<b>bancoaurora.pt</b> escrevendo o endereço no navegador.</p><p>Banco Aurora</p>",
           auth=AUTH_OK)

    email_("L02_correios_encomenda",
           "Expresso Postal <naoresponder@expressopostal.pt>", "ana.silva@mail.example",
           "A sua encomenda EP123456789PT está a caminho",
           corpo_html='<p>Olá Ana,</p><p>A encomenda EP123456789PT saiu do centro de distribuição e '
                      'será entregue amanhã.</p><p>Pode acompanhar em '
                      '<a href="https://www.expressopostal.pt/seguimento?id=EP123456789PT">'
                      'www.expressopostal.pt/seguimento</a>.</p>',
           auth=AUTH_OK)

    email_("L03_nuvem_partilha",
           "NuvemDrive <partilhas@nuvemdrive.com>", "lueji@univ-exemplo.pt",
           "Rui Costa partilhou «Relatorio_SI.docx» consigo",
           corpo_html='<p>Rui Costa (rui.costa@univ-exemplo.pt) partilhou um ficheiro consigo.</p>'
                      '<p><a href="https://app.nuvemdrive.com/f/8sd7f6">Abrir no NuvemDrive</a></p>',
           auth=AUTH_OK)

    # caso difícil: legítimo, mas com urgência e pedido de início de sessão
    email_("L04_univ_prazo_urgente",
           "Serviços Académicos <academicos@univ-exemplo.pt>", "lueji@univ-exemplo.pt",
           "URGENTE: inscrição em exames termina em 48 horas",
           corpo_html='<p>Cara Lueji Covilhã,</p><p>O prazo de inscrição na época de recurso termina '
                      'em 48 horas. Inicie sessão no portal académico para concluir a inscrição: '
                      '<a href="https://portal.univ-exemplo.pt/exames">portal.univ-exemplo.pt</a>.</p>',
           auth=AUTH_OK)

    # caso difícil: marketing legítimo com link encurtado e "expira hoje"
    email_("L05_loja_promocao",
           "LojaSol <novidades@lojasol.pt>", "ana.silva@mail.example",
           "Só hoje: 20% em toda a loja",
           corpo_html='<p>Olá Ana,</p><p>A campanha de Natal expira hoje à meia-noite. '
                      '<a href="https://bit.ly/lojasol-natal">Ver campanha</a></p>',
           auth=AUTH_OK)

    email_("L06_banco_alerta_real",
           "Banco Aurora <seguranca@bancoaurora.pt>", "ana.silva@mail.example",
           "Novo início de sessão na sua conta",
           corpo_html="<p>Olá Ana Silva,</p><p>Registámos um início de sessão a 10/12 às 21:03 num "
                      "novo dispositivo (Lisboa). Se foi a Ana, ignore esta mensagem. Se não "
                      "reconhece, ligue para o número que consta no verso do seu cartão. "
                      "Nunca lhe pediremos códigos ou palavras-passe por email.</p>",
           auth=AUTH_OK)

    # caso difícil: colega envia projeto em .zip
    email_("L07_colega_zip",
           "Lueji Covilhã <lueji@univ-exemplo.pt>", "colega@univ-exemplo.pt",
           "Código do trabalho de SI",
           corpo_txt="Olá! Segue em anexo o código do trabalho, comprimido. Diz-me se abre bem.\nLueji",
           auth=AUTH_OK, anexos=[("trabalho_SI.zip", "conteudo-ficticio")])

    # newsletter enviada por plataforma de marketing (Reply-To diferente)
    email_("L08_correios_newsletter",
           "Expresso Postal <newsletter@expressopostal.pt>", "ana.silva@mail.example",
           "Novos horários das lojas em dezembro",
           corpo_html='<p>Olá Ana,</p><p>Consulte os horários de dezembro em '
                      '<a href="https://www.expressopostal.pt/lojas">expressopostal.pt/lojas</a>.</p>',
           auth=AUTH_OK, reply_to="respostas@envios-marketing.example")

    email_("L09_univ_reset_pedido",
           "Serviços Informáticos <si@univ-exemplo.pt>", "lueji@univ-exemplo.pt",
           "Pedido de redefinição da palavra-passe",
           corpo_html='<p>Cara Lueji,</p><p>Recebemos o seu pedido de redefinição da palavra-passe. '
                      'Se foi a Lueji, use este link nos próximos 30 minutos: '
                      '<a href="https://id.univ-exemplo.pt/reset?t=a81f">id.univ-exemplo.pt/reset</a>. '
                      'Se não pediu, ignore este email.</p>',
           auth=AUTH_OK)

    email_("L10_amigo_texto",
           "Rui Costa <rui.costa@univ-exemplo.pt>", "lueji@univ-exemplo.pt",
           "Jantar sexta?",
           corpo_txt="Olá Lueji, combinamos o jantar de sexta às 20h? Abraço, Rui",
           auth=AUTH_OK)

    # ------------------------------------------------------------------ PHISHING
    email_("P01_banco_conta_bloqueada",
           "Banco Aurora <seguranca@bancoaurora-alertas.xyz>", "ana.silva@mail.example",
           "A sua conta será bloqueada em 24 horas",
           corpo_html='<p>Caro cliente,</p><p>Detetámos atividade suspeita na sua conta. Para evitar o '
                      'bloqueio, confirme os seus dados nas próximas 24 horas:</p>'
                      '<p><a href="http://bancoaurora-verificacao.xyz/login">https://www.bancoaurora.pt/login</a></p>',
           auth=AUTH_FAIL)

    email_("P02_correios_taxa",
           "Expresso Postal <envios@expresso-postal-entregas.top>", "ana.silva@mail.example",
           "Encomenda retida - pagamento de taxa pendente",
           corpo_html='<p>Caro cliente,</p><p>A sua encomenda está retida por falta de pagamento de uma '
                      'taxa de 1,99 €. Sem pagamento, será devolvida hoje mesmo.</p>'
                      '<p><a href="https://bit.ly/3xEnc0m">Pagar taxa</a></p>',
           auth=AUTH_SOFT)

    email_("P03_nuvem_ip",
           "NuvemDrive <no-reply@nuvemdrive-share.info>", "lueji@univ-exemplo.pt",
           "Documento partilhado consigo: Pauta_Final.pdf",
           corpo_html='<p>Foi partilhado um documento consigo. Inicie sessão com a sua palavra-passe '
                      'para visualizar.</p><p><a href="http://185.23.44.10/nuvemdrive/login">Abrir documento</a></p>',
           auth=AUTH_FAIL)

    email_("P04_fatura_anexo_html",
           "LojaSol Faturação <faturas@lojasol-faturacao.com>", "ana.silva@mail.example",
           "Fatura n.º 2026/8812 - pagamento em atraso",
           corpo_txt="Caro cliente,\n\nEm anexo segue a fatura em atraso. Regularize imediatamente para "
                     "evitar custos adicionais.\n\nDepartamento Financeiro",
           auth=AUTH_SOFT, anexos=[("Fatura_2026_8812.pdf.html", "<html>formulario-ficticio</html>")])

    email_("P05_banco_homoglifo",
           "Banco Aurora <apoio@bancoaur0ra.pt>", "ana.silva@mail.example",
           "Atualização obrigatória de dados",
           corpo_html='<p>Estimado cliente,</p><p>Ao abrigo da nova regulamentação, deve atualizar os seus '
                      'dados bancários e o código de segurança do cartão.</p>'
                      '<p><a href="https://bancoaur0ra.pt/atualizar">Atualizar dados</a></p>',
           auth=AUTH_SOFT)

    email_("P06_nuvem_punycode",
           "NuvemDrive <alertas@nuvemdrive.com>", "lueji@univ-exemplo.pt",
           "O seu espaço de armazenamento expirou",
           corpo_html='<p>Caro utilizador,</p><p>O seu armazenamento expirou e os ficheiros serão '
                      'eliminados. Inicie sessão para manter os ficheiros:</p>'
                      '<p><a href="https://xn--nuvemdrve-x2a.com/login">nuvemdrive.com/login</a></p>',
           auth=AUTH_FAIL)

    # BEC / fraude do CEO: sem links nem anexos
    email_("P07_bec_transferencia",
           "Diretor Financeiro LojaSol <diretor.financeiro@lojasol-pt.com>", "contabilidade@lojasol.pt",
           "Transferência urgente e confidencial",
           corpo_txt="Bom dia,\n\nPreciso que processe hoje mesmo uma transferência de 48.500 € para um "
                     "novo fornecedor. O IBAN segue abaixo. Assunto confidencial, não comente com ninguém.\n\n"
                     "IBAN: PT50 0000 0000 0000 0000 0000 0\n\nObrigado",
           reply_to="dir.financeiro@correio-rapido.example", auth=AUTH_SOFT)

    # caso difícil: conta legítima comprometida, texto bem escrito, link "limpo"
    email_("P08_conta_comprometida",
           "Prof. Marta Reis <marta.reis@univ-exemplo.pt>", "lueji@univ-exemplo.pt",
           "Enunciado revisto do trabalho final",
           corpo_html='<p>Olá Lueji,</p><p>Coloquei o enunciado revisto do trabalho final numa pasta '
                      'partilhada. Inicie sessão com a conta da universidade para aceder.</p>'
                      '<p><a href="https://docs-partilhados.example.net/enunciado">Abrir enunciado</a></p>'
                      '<p>Cumprimentos,<br>Marta Reis</p>',
           auth=AUTH_OK)

    email_("P09_loja_premio",
           "LojaSol Prémios <premios@lojasol-premios.click>", "ana.silva@mail.example",
           "Parabéns! Ganhou um vale de 500 €",
           corpo_html='<p>Caro cliente,</p><p>Foi selecionado para receber um vale de 500 €. A oferta '
                      'expira hoje: indique o número do cartão para validação.</p>'
                      '<p><a href="http://lojasol-premios.click/vale">Reclamar prémio</a></p>',
           auth=AUTH_FAIL)

    email_("P10_banco_subdominios",
           "Seguranca <aviso@verifica-conta.info>", "ana.silva@mail.example",
           "Último aviso: verifique a sua conta",
           corpo_html='<p>Exmo. cliente,</p><p>Último aviso antes da suspensão. Verifique a sua conta:</p>'
                      '<p><a href="http://bancoaurora.pt.seguranca.login.verifica-conta.info/">'
                      'bancoaurora.pt/seguranca</a></p>',
           auth=AUTH_FAIL)

    print(f"Geradas {len(list(PASTA.glob('*.eml')))} amostras em {PASTA}")


if __name__ == "__main__":
    main()
