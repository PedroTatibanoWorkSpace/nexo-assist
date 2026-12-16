# 0002. O turno é orquestrado no pacote do agent, com portas pequenas

Data: 2026-12-16

## Contexto

A web precisa responder ao funcionário com streaming. As evals precisam rodar o mesmo turno com o modelo real, fora do Next. Se cada uma tiver a sua orquestração, a eval mede um caminho que não é o de produção.

## Decisão

- `runTurn` fica em `packages/agent`. Ele recebe tudo o que tem efeito por injeção: o modelo (`LanguageModelV4`), o cliente do serviço de chamados, o relógio e uma porta `DraftStore` para gravar rascunhos.
- A web persiste a conversa, as mensagens e o trace, e transmite os eventos do turno (`TurnEvent`) para a tela. As evals usam um `DraftStore` em memória e o serviço de chamados em processo.
- Os testes do turno usam um modelo roteirizado que implementa `LanguageModelV4`, com o mesmo Mastra e as mesmas tools de produção. Esse modelo também roda a demo e o E2E sem chave (`AGENT_MODEL=scripted`).
- O adaptador do modelo nunca lança. Timeout, recusa, saída inválida e erro do provedor viram transferência para um analista com motivo `model_failure`, e o trace guarda o que foi gasto até ali.

## Consequências

- Web, evals e testes passam pelo mesmo código de turno.
- A troca de modelo é uma variável de ambiente; um modelo sem preço no catálogo falha na subida, em vez de aparecer como custo zero.
