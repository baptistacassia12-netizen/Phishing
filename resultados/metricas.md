# Métricas de avaliação

Gerado em 2026-12-12T12:33:36+00:00.

## Emails (20 amostras: 10 phishing, 10 legítimos)

| Limiar | VP | FP | FN | VN | Precisão | Sensibilidade | F1 | Exatidão |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 10 | 5 | 0 | 5 | 0.67 | 1.00 | 0.80 | 0.75 |
| 15 | 10 | 5 | 0 | 5 | 0.67 | 1.00 | 0.80 | 0.75 |
| 20 | 9 | 3 | 1 | 7 | 0.75 | 0.90 | 0.82 | 0.80 |
| 25 | 9 | 2 | 1 | 8 | 0.82 | 0.90 | 0.86 | 0.85 |
| 30 | 9 | 0 | 1 | 10 | 1.00 | 0.90 | 0.95 | 0.95 |
| 40 | 9 | 0 | 1 | 10 | 1.00 | 0.90 | 0.95 | 0.95 |
| 50 | 9 | 0 | 1 | 10 | 1.00 | 0.90 | 0.95 | 0.95 |
| 60 | 9 | 0 | 1 | 10 | 1.00 | 0.90 | 0.95 | 0.95 |
| 70 | 9 | 0 | 1 | 10 | 1.00 | 0.90 | 0.95 | 0.95 |
| 80 | 9 | 0 | 1 | 10 | 1.00 | 0.90 | 0.95 | 0.95 |

## URLs (14 amostras: 8 phishing, 6 legítimos)

| Limiar | VP | FP | FN | VN | Precisão | Sensibilidade | F1 | Exatidão |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 10 | 7 | 1 | 1 | 5 | 0.88 | 0.88 | 0.88 | 0.86 |
| 15 | 7 | 0 | 1 | 6 | 1.00 | 0.88 | 0.93 | 0.93 |
| 20 | 6 | 0 | 2 | 6 | 1.00 | 0.75 | 0.86 | 0.86 |
| 25 | 6 | 0 | 2 | 6 | 1.00 | 0.75 | 0.86 | 0.86 |

## Erros com o limiar de decisão (50)

- **Falso negativo:** P08_conta_comprometida (pontuação 15)

## Ablação por camada (limiar 50)

Pontuação recalculada sem os sinais de cada camada, para medir o seu contributo.

| Camada removida | VP | FN | FP | Sensibilidade | Pontuação média (phishing) |
|---|---:|---:|---:|---:|---:|
| (nenhuma — sistema completo) | 9 | 1 | 0 | 0.90 | 88.0 |
| ① Cabeçalhos e autenticação | 8 | 2 | 0 | 0.80 | 60.5 |
| ② Domínios semelhantes | 9 | 1 | 0 | 0.90 | 77.5 |
| ③ Links / URLs | 8 | 2 | 0 | 0.80 | 80.0 |
| ④ Conteúdo e anexos | 9 | 1 | 0 | 0.90 | 74.0 |

| Só uma camada ativa | VP | FN | FP | Sensibilidade |
|---|---:|---:|---:|---:|
| ① Cabeçalhos e autenticação | 1 | 9 | 0 | 0.10 |
| ② Domínios semelhantes | 0 | 10 | 0 | 0.00 |
| ③ Links / URLs | 0 | 10 | 0 | 0.00 |
| ④ Conteúdo e anexos | 0 | 10 | 0 | 0.00 |

## Emails em zona de revisão (MÉDIO, 25–49)

- L04_univ_prazo_urgente (pontuação 25)
- L07_colega_zip (pontuação 25)
