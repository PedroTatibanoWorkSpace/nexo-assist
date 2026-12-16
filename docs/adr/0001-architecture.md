# 0001. Monorepo com serviço de chamados separado e regras em código

Data: 2026-12-16

## Contexto

O agent conversa com o funcionário e age sobre um sistema de chamados legado, que às vezes fica fora do ar. Ele precisa seguir regras de negócio rígidas: campos obrigatórios, confirmação antes de criar, sem duplicata, privacidade, escopo, prioridade e prazo. Um modelo de linguagem segue instruções na maior parte das vezes, não sempre. Uma regra que vive só no prompt não tem garantia nem teste.

## Decisão

- **Monorepo** com pnpm workspaces e Turborepo. Um `pnpm dev` sobe tudo, e as fronteiras entre pacotes ficam explícitas.
- **`packages/core` é o domínio puro:** schemas zod, regras, prazo em horas úteis, matriz de prioridade, máquinas de estado e a fórmula de confiança. Não faz I/O e não conhece o modelo. As regras configuráveis ficam num arquivo só, `policy.config.ts`.
- **`apps/tickets` é um processo HTTP separado,** com banco próprio e contrato OpenAPI. Ele simula o legado, inclusive as falhas. A web só fala com ele por `packages/tickets-client`, que trata timeout, retry, circuit breaker e idempotência.
- **`packages/agent` interpreta e propõe.** Os agents recebem o modelo por injeção, e os testes usam um modelo falso roteirizado.
- **O turno é orquestrado em TypeScript comum** (`runTurn`): portões sem LLM, triagem, política, responder, pós-checagem e trace. O `runTurn` fica em `packages/agent` e a web persiste o resultado; o motivo está no ADR 0002.
- **O modelo não tem tool que cria ou altera chamado.** Criar e atualizar só acontece quando o funcionário confirma o rascunho na interface.
- **TypeScript 6.0,** e não o 7. O 7 é o compilador nativo e ainda não expõe a API que o Next, o knip e o drizzle-kit usam.

## Consequências

- As regras são testadas sem rede e sem custo. O que depende de linguagem é medido por evals com o modelo real.
- Dois processos e dois bancos para subir, resolvidos pelo Turborepo no `pnpm dev`.
- Uma mudança de regra é uma linha em `policy.config.ts`, mais o teste.
