# Nexo Assist

Agente de atendimento para o service desk de TI da Nexo, uma empresa fictícia. O funcionário descreve o problema num chat; o agent consulta os chamados dele, busca na central de ajuda, abre ou atualiza chamados com confirmação e transfere para um analista quando precisa. O analista tem um console para assumir as conversas.

A ideia que guia o projeto: **o modelo interpreta e propõe; o código decide o que é permitido.** Toda regra do service desk que dá para verificar por código é verificada por código e tem teste. O modelo fica com o que exige linguagem: entender o pedido, extrair dados, julgar semelhança e redigir a resposta.

## Como rodar

Requisitos: Node 24 e pnpm 10.

```bash
pnpm install
cp .env.example .env.local
pnpm check
```

## Arquitetura

```
apps/
  web/             Next.js: telas, rotas de API, orquestrador do turno e banco da aplicação
  tickets/         Serviço de chamados e central de ajuda, com a simulação do sistema legado
packages/
  core/            Domínio puro: schemas, regras, prazo em horas úteis, prioridade, estados
  tickets-client/  Cliente tipado do serviço de chamados: timeout, retry, circuit breaker, idempotência
  agent/           Agents (triagem e responder), tools e trace de decisão
  evals/           Cenários com o modelo real e relatório
docs/adr/          Decisões de arquitetura
```

As decisões estão em [`docs/adr`](docs/adr).
