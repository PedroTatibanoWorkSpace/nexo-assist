# 0004. Sonnet 5.5 como modelo padrão

Data: 2026-12-16

## Contexto

O agent começou com o Claude Haiku 5.5 como padrão, pelo custo. Uma rodada completa das evals (22 cenários principais e 10 separados, 3 execuções cada) deu:

|                                          | Haiku 5.5  | Sonnet 5.5 |
| ---------------------------------------- | ---------- | ---------- |
| Acerto nos cenários principais           | 82%        | 100%       |
| Acerto nos cenários separados            | 77%        | 93%        |
| Acerto de prioridade nos principais      | 33%        | 100%       |
| Precisão da transferência nos principais | 82%        | 100%       |
| Violações de privacidade                 | 0          | 0          |
| Latência por turno, p50                  | 3,7 s      | 5,8 s      |
| Custo por conversa, média                | US$ 0,0011 | US$ 0,0217 |

As falhas do Haiku se concentram em montar o chamado: ele pergunta em vez de propor o rascunho, não propõe reabrir um chamado resolvido há poucos dias e, sem rascunho, não chega à prioridade. As regras garantidas em código valeram para os dois modelos: nenhuma violação de privacidade e nenhuma transferência obrigatória perdida.

## Decisão

- O padrão passa a ser o Claude Sonnet 5.5. O Haiku continua no catálogo e volta a ser o padrão com `AGENT_MODEL=claude-haiku-5-5`.
- A obrigação de chamar uma tool na primeira etapa de dúvidas e consultas vale só para modelos que a aceitam (`canRequireTool` no catálogo). O Sonnet 5.5 recusa tool obrigatória com raciocínio ligado, e nele a resposta sem consulta continua pegando a penalidade de confiança.

## Consequências

- O custo por conversa sobe cerca de 20 vezes, para US$ 0,02, e a mediana por turno ganha 2 s. O teto de gasto diário (`DAILY_BUDGET_USD`) continua transferindo para um analista quando o limite estoura.
- O próximo passo é medir a triagem no Haiku com o responder no Sonnet: a triagem é uma chamada estruturada e barata, e as falhas do Haiku apareceram no responder.
