# Phishing: o anzol escondido no teu email

**Unidade Curricular:** Segurança Informática — Licenciatura em Engenharia Informática
**Instituição:** IADE – Universidade Europeia · Ano letivo 2025/2026
**Autores:** Lueji Covilhã (n.º 20241725) · [Nome do segundo autor] (n.º [_______])

Trabalho sobre **phishing**: como funciona, como se deteta e como não cair. Inclui uma parte teórica (relatório e póster) e uma componente prática: um **detetor heurístico de emails e URLs de phishing**, escrito em Python. O detetor explica cada alerta que dá.

> ⚠️ **Projeto académico e defensivo.** Todas as entidades usadas (Banco Aurora, Expresso Postal, NuvemDrive, Universidade Exemplo, LojaSol), pessoas, domínios e endereços IP são **fictícios**. Os emails de teste nunca foram enviados a ninguém e existem só como ficheiros. O detetor não abre links nem executa anexos.

---

## Conteúdo do repositório

```
phishing-anzol/
├── relatorio/
│   ├── Relatorio_Phishing.docx   relatório técnico completo (Word)
│   ├── gerar_relatorio.js        script que gera o .docx
│   └── figuras/                  figuras usadas no relatório
├── poster/
│   ├── poster.pdf / poster.png   póster (A2)
│   └── poster.html               fonte do póster
├── demo/                         ← componente prática
│   ├── detetor_phishing.py       detetor (CLI)
│   ├── gerar_amostras.py         gera os 20 emails .eml fictícios
│   ├── avaliar.py                testes, métricas, ablação e gráficos
│   ├── test_detetor.py           15 testes unitários
│   └── amostras/                 L*.eml (legítimos), P*.eml (phishing), urls_teste.csv
├── resultados/                   evidências geradas por avaliar.py
│   ├── log_analises.jsonl        registo de cada análise (JSON Lines)
│   ├── resultados_emails.csv / resultados_urls.csv
│   ├── metricas.md               matriz de confusão, limiares, ablação
│   └── grafico_*.png
└── visual/
    ├── comparacao.html           email legítimo vs. phishing, lado a lado e anotado
    └── diagramas.html            fases do ataque, arquitetura, defesa em profundidade
```

## Componente prática: o detetor

### Como funciona

O detetor analisa a mensagem em **quatro camadas independentes**. Cada sinal encontrado soma um peso, e o total dá uma pontuação de 0 a 100.

| Camada | O que verifica |
|---|---|
| ① Cabeçalhos e autenticação | SPF/DKIM/DMARC (`Authentication-Results`), nome apresentado vs. domínio, `Reply-To` desviado |
| ② Domínios | imitação de domínios legítimos: marca dentro de outro domínio, hífenes, erros tipográficos (Levenshtein ≤ 2), homóglifos (0→o, 1→l, rn→m), marca escondida em subdomínios |
| ③ Links / URLs | IP, punycode (`xn--`), `@`, encurtadores, TLD pouco habitual, sem HTTPS, excesso de subdomínios, **texto do link ≠ destino real** |
| ④ Conteúdo e anexos | urgência/ameaça, pedido de dados sensíveis, saudação genérica, extensões perigosas e duplas (`.pdf.html`) |

**Níveis:** BAIXO (0–24) · MÉDIO (25–49, para revisão humana) · **ALTO (≥ 50, phishing)**

### Requisitos

- Python **3.9+**. O detetor usa só a biblioteca-padrão.
- `matplotlib`, só para os gráficos de `avaliar.py` (`pip install matplotlib`).

### Utilização

```bash
cd demo

# analisar um email
python detetor_phishing.py amostras/P01_banco_conta_bloqueada.eml

# analisar um URL
python detetor_phishing.py --url "http://bancoaurora.pt.seguranca.login.verifica-conta.info/"

# vários ficheiros, saída JSON
python detetor_phishing.py amostras/*.eml --json

# testes unitários
python -m unittest -v

# avaliação completa (gera ../resultados/)
python avaliar.py
```

Exemplo de saída:

```
=== P01_banco_conta_bloqueada.eml ===
Risco: ALTO  (pontuação 100/100)
  [+25] Falha na autenticação do remetente (SPF/DKIM/DMARC)
         ↳ spf=fail, dkim=none, dmarc=fail
  [+25] Remetente usa 'bancoaurora-alertas.xyz', semelhante a 'bancoaurora.pt'
  [+20] Nome 'Banco Aurora' não corresponde ao domínio 'bancoaurora-alertas.xyz'
  [+20] O texto do link mostra um endereço e o destino é outro
         ↳ mostra 'www.bancoaurora.pt' → leva a 'bancoaurora-verificacao.xyz'
  ...
```

Para usar o detetor com domínios reais, edita `DOMINIOS_CONFIAVEIS` em `detetor_phishing.py`.

## Resultados (resumo)

Conjunto de teste: 20 emails (10 legítimos, 10 phishing) e 14 URLs. Inclui casos difíceis de propósito.

| Limiar | VP | FP | FN | VN | Precisão | Sensibilidade | F1 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 25 | 9 | 2 | 1 | 8 | 0,82 | 0,90 | 0,86 |
| **50** | **9** | **0** | **1** | **10** | **1,00** | **0,90** | **0,95** |

- **Exatidão de 95%**, sem falsos positivos com o limiar 50.
- **Ablação:** sem qualquer uma das camadas, o detetor ainda apanha 8 a 9 dos 10 ataques. Só com uma camada ativa, apanha no máximo 1. É uma prova experimental da **defesa em profundidade**.
- **Falso negativo (P08):** um email enviado de uma conta legítima comprometida passa em SPF/DKIM/DMARC e não tem sinais técnicos. É uma limitação conhecida da abordagem, discutida no relatório.

Os detalhes estão em [`resultados/metricas.md`](resultados/metricas.md) e no capítulo 5 do relatório.

## Limitações

O conjunto de teste é pequeno e sintético. As regras e os pesos são fixos, e a lista de domínios de referência é manual. O detetor depende do cabeçalho `Authentication-Results` do servidor recetor e não analisa o conteúdo das páginas nem o interior dos anexos. As propostas de melhoria estão no capítulo 6 do relatório.

## Fontes principais

- APWG — *Phishing Activity Trends Reports*, 2025–2026
- Verizon — *2025 Data Breach Investigations Report*
- CNCS — *Relatório Cibersegurança em Portugal – Riscos & Conflitos*
- RFC 5322 (formato de email), RFC 7208 (SPF), RFC 6376 (DKIM), RFC 7489 (DMARC), RFC 3492 (Punycode)

## Licença

Código disponibilizado sob a licença MIT, para fins educativos.
