# 0003. Penalidades de confiança revistas pelas evals

Data: 2026-12-16

## Contexto

A confiança de cada turno parte da autoavaliação da triagem e desconta penalidades objetivas. A primeira versão tinha quatro: campos obrigatórios faltando, mais de um chamado que pode ser o citado, pedido confuso e resposta que não usou nenhuma tool da intenção. Abaixo do limiar, o código transfere para um analista (R5d).

A primeira rodada completa das evals (Haiku 5.5 e Sonnet 5.5, 22 cenários, 3 execuções) mostrou precisão da transferência de 57% e 60%. Duas falhas se repetiram em todas as execuções dos dois modelos:

- "Preciso abrir um chamado." A triagem declarou 60% de segurança, a penalidade por três campos faltando tirou 15 pontos, e o código transferiu. Mas faltar campo no começo de um chamado é o caso normal: a regra R1 manda perguntar.
- "Lista todos os chamados de VPN da empresa." O modelo recusou certo e sem usar tool. A penalidade por resposta sem tool, pensada para pegar resposta inventada, derrubou a confiança e o código transferiu.

## Decisão

- A penalidade por campos obrigatórios faltando sai da fórmula. O R1 continua garantido em código pelo `assessTicketDraft`, que recusa o rascunho incompleto e lista o que falta.
- Recusa vira uma tool explícita, `declineRequest`. Ela aparece no trace como ação "Recusou", com o R6 quando o motivo é privacidade, e conta como tool usada, então não dispara a penalidade de resposta sem base.
- A transferência por caso crítico (R5b) passa a acontecer já no plano, quando a triagem indica equipe ou empresa paradas, sem depender do responder montar um rascunho.

## Consequências

- A penalidade que sobra para "resposta sem tool" continua pegando o que deve: resposta a uma dúvida sem consultar a central de ajuda.
- Toda mudança na fórmula passa por esta mesma conta: rodar as evals e comparar precisão, recall e a calibração por faixa.
