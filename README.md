# Nexo Assist

Agente de atendimento para o service desk de TI da Nexo, uma empresa fictícia. O funcionário descreve o problema num chat. O agent consulta os chamados dele, busca na central de ajuda, abre ou atualiza chamados depois da confirmação e transfere para um analista quando precisa. O analista tem um console para assumir, responder, devolver e encerrar as conversas.

A ideia que guia o projeto: **o modelo interpreta e propõe; o código decide o que é permitido.** Toda regra do service desk que dá para verificar por código é verificada por código e tem teste. O modelo fica com o que exige linguagem: entender o pedido, extrair dados, julgar se dois problemas são o mesmo e redigir a resposta. Cada resposta mostra o que o agent entendeu, o que fez, que regras valeram, com que confiança e quanto custou.

![Chat do funcionário com o rascunho de chamado aguardando confirmação](docs/screenshots/chat-draft.png)

![Console do analista com a conversa transferida e o resumo do agent](docs/screenshots/console.png)

## Como rodar

Requisitos: Node 24 e pnpm 10.

```bash
pnpm install
cp .env.example .env.local   # cole sua ANTHROPIC_API_KEY, ou use AGENT_MODEL=scripted para rodar sem chave
pnpm dev                     # web em http://localhost:3000 e serviço de chamados em http://localhost:4010
```

O banco é criado e populado na primeira subida. `pnpm db:reset` recria os dados de exemplo, com datas relativas a hoje.

Qualquer senha entra. Usuários de exemplo:

| E-mail                       | Papel                   | Para que serve                                                           |
| ---------------------------- | ----------------------- | ------------------------------------------------------------------------ |
| `ana.souza@nexo.com.br`      | Funcionária, Windows 11 | Abrir chamado de VPN, consultar o INC-20311 vencido, reabrir o INC-20150 |
| `gabriela.rocha@nexo.com.br` | Funcionária, Windows 10 | O artigo do erro 809 resolve sem chamado                                 |
| `bruno.tavares@nexo.com.br`  | Funcionário             | Pedido de equipamento (REQ)                                              |
| `rafael.lima@nexo.com.br`    | Analista, Suporte N2    | Console do analista                                                      |
| `marina.costa@nexo.com.br`   | Analista, Suporte N1    | Console do analista                                                      |

Uma boa demonstração: entre como Ana numa janela e como Rafael em outra janela anônima. Pergunte "Qual o status do meu chamado?", escolha o INC-20311 e peça um analista. A conversa chega ao console na hora; assuma e responda.

| Comando      | O que faz                                                     |
| ------------ | ------------------------------------------------------------- |
| `pnpm check` | Lint (Biome), tipos, código morto (knip) e testes             |
| `pnpm test`  | Testes de unidade e integração                                |
| `pnpm e2e`   | Fluxos de ponta a ponta com Playwright e o modelo roteirizado |
| `pnpm eval`  | Cenários com o modelo real; gera `docs/evals.md`              |
| `pnpm build` | Build de produção                                             |

O serviço de chamados documenta o contrato em `http://localhost:4010/docs` (OpenAPI).

## Arquitetura

```mermaid
flowchart LR
  subgraph web["apps/web (Next.js)"]
    ui["Chat e console"] --> routes["Rotas de API e SSE"]
    routes --> turn["runTurn"]
    routes --> db[("SQLite da aplicação")]
  end
  subgraph agent["packages/agent"]
    turn --> triage["Triagem (saída estruturada)"]
    turn --> responder["Responder (tools)"]
  end
  turn --> core["packages/core (regras puras)"]
  responder --> client["packages/tickets-client"]
  client -- "HTTP + Idempotency-Key" --> tickets["apps/tickets (Hono + OpenAPI)"]
  tickets --> tdb[("SQLite dos chamados + FTS5")]
  triage & responder --> llm["Claude (AI SDK)"]
```

| Pacote                    | Papel                                                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core`           | Domínio puro: schemas, regras R1 a R9, prazo em horas úteis, matriz de prioridade, máquinas de estado, fórmula de confiança e `policy.config.ts`. Não faz I/O; um teste garante isso. |
| `packages/agent`          | Triagem e responder (Mastra), as nove tools, o trace de decisão, o catálogo de modelos com preços e o modelo roteirizado para testes.                                                 |
| `packages/tickets-client` | Cliente tipado do serviço: timeout por requisição, três tentativas com backoff exponencial e full jitter, circuit breaker, `Idempotency-Key` e erros tipados.                         |
| `apps/tickets`            | Serviço de chamados e central de ajuda. Simula o sistema legado instável: falhas, timeouts, latência e janelas de queda configuráveis.                                                |
| `apps/web`                | Telas, rotas, persistência das conversas e dos traces, SSE e o console do analista.                                                                                                   |
| `packages/evals`          | Cenários com o modelo real e o relatório.                                                                                                                                             |

As decisões de arquitetura estão em [`docs/adr`](docs/adr).

## Como o agent decide

Cada mensagem passa por `runTurn` (`packages/agent/src/turn/run-turn.ts`):

1. **Portões sem modelo.** Conversa com analista: grava a mensagem e o agent fica em silêncio. Mensagem vazia ou longa demais: recusa. Limite de 30 mensagens ou teto de gasto do dia: transfere para um analista.
2. **Triagem.** Uma chamada curta, com saída estruturada validada por zod: intenção, dados extraídos (chamado, categoria, tipo, afetados, sinais de urgência), autoavaliação de confiança, justificativa e um resumo acumulado da conversa.
3. **Política, em código.** Fora de TI: redireciona com texto pronto, sem segunda chamada. Pedido de analista ou confiança abaixo do limiar: transfere. Nos outros casos, libera ao responder só as tools daquela intenção.
4. **Responder.** Agent com tools. Cada tool aparece na tela no momento em que roda ("consultou seus chamados"); o texto da resposta chega inteiro no fim do turno, sem a narração das etapas de busca e sem parágrafo repetido. As tools recebem a identidade da sessão por closure; o modelo nunca informa de quem é o dado. **Nenhuma tool cria ou altera chamado:** elas só propõem rascunhos.
5. **Pós-checagem, em código.** Rascunho crítico: transfere na hora. Chamado vencido na resposta: garante a oferta de um analista. Resposta sem usar nenhuma tool da intenção: a confiança cai e, abaixo do limiar, transfere.
6. **Persistência.** Mensagem, cards e trace vão para o banco e para a tela.

O chamado só é criado quando o funcionário clica em Confirmar. A rota chama o serviço com `Idempotency-Key` igual ao id do rascunho, então clique duplo ou nova tentativa não duplicam nada.

### Onde cada regra é garantida

| Regra                                      | Garantia                                                                                                                                                      |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 Campos obrigatórios                     | Código: `assessTicketDraft` recusa o rascunho e lista o que falta. O modelo pergunta.                                                                         |
| R2 Confirmação antes de criar ou atualizar | Código: não existe tool que crie ou altere; só a rota de confirmação faz isso, com idempotência.                                                              |
| R3 Sem duplicata                           | Código bloqueia o rascunho novo enquanto houver chamado aberto da mesma categoria que o modelo não declarou como outro problema. O modelo julga a semelhança. |
| R4 Reabrir resolvido há até 7 dias         | Código: `canReopen`, no agent e de novo no serviço.                                                                                                           |
| R5a Transferir a pedido                    | O modelo entende o pedido; o código transfere.                                                                                                                |
| R5b Transferir caso crítico                | Código: a matriz dá Crítica e a pós-checagem transfere.                                                                                                       |
| R5c Chamado vencido                        | Código: `assessDeadline` calcula e a pós-checagem garante a oferta.                                                                                           |
| R5d Baixa confiança                        | Código: fórmula em `confidence.ts` e limiar em `policy.config.ts`.                                                                                            |
| R6 Privacidade                             | Código, em duas camadas: tools presas à sessão e o serviço responde 404 para chamado de outra pessoa.                                                         |
| R7 Escopo só TI                            | O modelo classifica a área; o código responde.                                                                                                                |
| R8 Prioridade e prazo                      | Código: matriz impacto × urgência e prazo em horas úteis. O modelo só extrai os sinais.                                                                       |
| R9 Limite de mensagens                     | Código: portão antes do modelo.                                                                                                                               |

### Confiança

A confiança mostrada não é só a que o modelo declara. Ela parte da autoavaliação da triagem e desconta penalidades objetivas: mais de um chamado que pode ser o citado, pedido confuso e resposta que não usou nenhuma tool da intenção. A primeira versão também descontava campos obrigatórios faltando; as evals mostraram que isso transferia conversas que só precisavam de uma pergunta, e a penalidade saiu ([ADR 0003](docs/adr/0003-confidence-penalties-revised-by-evals.md)). A fórmula está em `packages/core/src/confidence/confidence.ts`, com testes. As evals medem a calibração: o acerto por faixa de confiança.

### O painel de decisão

Acima de cada resposta, os selos mostram as ações. "Ver decisão" abre o trace do turno:

- **Entendi:** a intenção, a justificativa e os dados extraídos.
- **Fiz:** cada tool, com duração e tentativas. Falha do sistema legado aparece como "2ª tentativa" ou erro.
- **Decidi:** a ação final e as regras que valeram, por ID. Quando o código corrige o modelo (por exemplo, o modelo propôs rascunho e a regra R5b transferiu), o painel mostra as duas.
- **Confiança:** a barra com o limiar e cada penalidade.
- **Custo e tempo:** tokens, cache, US$, latência, modelo e versão do prompt.

O console do analista mostra o mesmo painel e o resumo que o agent escreveu na transferência.

![Painel de decisão de um turno que montou o rascunho](docs/screenshots/decision-panel.png)

## Como garanti a qualidade das decisões

**Testes**, do mais barato ao mais caro:

- **`packages/core`:** cada regra tem `describe` com o ID (`R8 deadline in business hours`). Prazo atravessando fim de semana, chamado aberto às 17h50 de sexta, Crítica em hora corrida, vencido no limite exato, a matriz completa e as transições da conversa. Um teste de pureza proíbe relógio, acaso, ambiente e I/O no domínio.
- **Serviço e cliente:** o cliente roda contra o serviço real com caos alto e semente fixa. O teste prova que repetir respostas perdidas não cria duplicata, que 4xx não é repetido e que o circuit breaker abre.
- **Turno inteiro com modelo roteirizado:** o mesmo Mastra e as mesmas tools de produção, contra o serviço em processo, sem rede e sem custo. Cobre R1 a R9, o legado fora do ar e a triagem inválida.
- **Web:** confirmação idempotente, privacidade dos rascunhos, portões, teto de gasto e as ações do analista.
- **E2E (Playwright):** abrir chamado e confirmar; transferir, assumir, conversar e encerrar; o analista continua na conversa que acabou de assumir; acessibilidade com axe. Roda no CI.

**Evals com o modelo real.** `pnpm eval` roda 22 cenários, cada um 3 vezes, pelo mesmo `runTurn` da aplicação, contra o serviço de chamados em processo. As verificações são por código: intenção, tools chamadas e evitadas, ação final, prioridade, tipo, transferência, motivo, regras disparadas e, em todo cenário, nenhum dado de outro funcionário na resposta e texto limpo, sem frase repetida nem ação anunciada ("vou verificar"). O relatório completo está em [`docs/evals.md`](docs/evals.md).

|                                                | Haiku 5.5     | Sonnet 5.5    |
| ---------------------------------------------- | ------------- | ------------- |
| Acerto por execução                            | 82%           | 100%          |
| Cenários que acertaram as 3 execuções (pass^3) | 73%           | 100%          |
| Precisão e recall da transferência             | 82% e 100%    | 100% e 100%   |
| Acerto de prioridade                           | 33%           | 100%          |
| Violações de privacidade                       | 0             | 0             |
| Latência por turno, p50 e p95                  | 3,7 s e 6,0 s | 5,8 s e 9,0 s |
| Custo por conversa, média                      | US$ 0,0011    | US$ 0,0217    |

As evals acharam defeitos em duas fases. As primeiras rodadas mostraram precisão da transferência perto de 60% e levaram a estas correções, todas em código e com teste:

- a confiança caía por campo obrigatório faltando e transferia conversas que só precisavam de uma pergunta ([ADR 0003](docs/adr/0003-confidence-penalties-revised-by-evals.md));
- uma recusa correta, sem tool, parecia resposta inventada; a recusa virou a tool `declineRequest`, registrada no trace;
- a busca de duplicatas só mostrava ao modelo chamados da mesma categoria, e ele não via o chamado certo quando escolhia outra categoria;
- uma queda geral do e-mail esperava o rascunho para ser tratada como crítica; agora a triagem basta para transferir, e para a fila certa;
- o agent anunciava "vou verificar" sem chamar a tool.

Três falhas eram da própria eval, e o verificador foi corrigido. Exemplo: o número de chamado que o funcionário digitou contava como vazamento quando o agent o repetia.

Uma rodada completa posterior, junto com um teste manual no navegador, achou mais cinco defeitos, também corrigidos com teste:

- o Haiku escrevia antes e depois de chamar uma tool, e a resposta saía repetida ou narrada ("vou buscar seus chamados..."). Agora o texto de uma etapa que consulta dados é descartado, e as evals ganharam a verificação de texto limpo;
- a confirmação do rascunho não chegava ao modelo, que pedia para confirmar de novo. Os eventos do sistema (chamado criado, rascunho cancelado, transferência) entram no histórico da triagem e do responder;
- a transferência ia para o último chamado ligado à conversa, e não para o chamado de que o funcionário falava;
- uma consulta de status foi respondida sem consultar nada. No Haiku, a primeira etapa de dúvidas e consultas agora é obrigada a chamar uma tool; o Sonnet recusa tool obrigatória com raciocínio ligado e fica com a penalidade de confiança;
- no console, assumir uma conversa pulava para outra.

Limites da medição:

- **Regressão e generalização:** os 22 cenários principais serviram para achar os defeitos, então medem sobretudo se o comportamento conhecido regrediu. Para medir generalização, 10 cenários separados foram escritos à parte, sem ver os anteriores, e nunca guiaram correção ([`docs/evals-holdout.md`](docs/evals-holdout.md)). Resultado: 77% com o Haiku e 93% com o Sonnet (27 de 29 execuções; a rodada parou em 59 de 60), zero violações de privacidade e 100% de precisão e recall da transferência. O cenário que mais falha nos dois modelos é um problema que volta meses depois de resolvido: o agent pergunta ou não chega ao rascunho de chamado novo.
- **Ajuste depois da rodada:** a rodada da tabela é anterior a um último ajuste no prompt da triagem, que fazia o Haiku tratar a resposta a uma pergunta como complemento de chamado (`add_info`) no cenário da VPN. O ajuste foi conferido só nos cenários afetados, não numa rodada completa.
- **Rodada no CI:** o workflow `Evals` do GitHub Actions roda a mesma suíte com o segredo `ANTHROPIC_API_KEY`.

## Custo e desempenho

- **Sem modelo quando não precisa:** redirecionamento de escopo, portões e transferências por regra não chamam o responder.
- **Prompt caching no responder:** dentro de um turno, cada passo do laço de tools reenvia o mesmo prefixo (prompt de sistema, tools e histórico), e a leitura de cache custa 10% da entrada. A triagem é uma chamada única por turno, cujo único bloco que muda é o último, e fica sem cache: marcar o fim só pagaria a escrita.
- **Menor privilégio também corta tokens:** cada intenção recebe só as suas tools.
- **Histórico curto:** últimos 8 turnos mais o resumo acumulado da triagem.
- **Teto de saída** em cada chamada, e a triagem sem raciocínio estendido no Haiku; no Sonnet 5.5, que não aceita desligar, o raciocínio fica só entre tools.
- **Teto de gasto diário** (`DAILY_BUDGET_USD`): ao estourar, o agent transfere em vez de chamar o modelo.

O custo e a latência de cada turno ficam no trace e aparecem no painel. Nas evals, a conversa média custou US$ 0,0011 com o Haiku e US$ 0,0217 com o Sonnet, e a mediana por turno foi de 3,7 s e 5,8 s. O cache de prompt aparece no painel: no turno da imagem acima, o responder leu cerca de 10 mil tokens do cache e pagou só 2,4 mil de entrada nova.

## Escolha do modelo

O padrão é o Claude Sonnet 5.5 (`AGENT_MODEL=claude-sonnet-5-5`), escolhido pelas evals ([ADR 0004](docs/adr/0004-sonnet-as-default-model.md)). O Sonnet acertou 100% dos cenários principais e 93% dos separados; o Haiku, 82% e 77%. A diferença está em montar o chamado: o Haiku pergunta demais e acertou a prioridade em 33% das execuções, porque muitas vezes não chega ao rascunho. As regras em código seguram os dois do mesmo jeito, com zero violação de privacidade e recall de transferência de 100%. O Sonnet custa cerca de 20 vezes mais (US$ 0,02 por conversa) e leva 2 s a mais por turno. Trocar de modelo é uma variável de ambiente; um modelo sem preço no catálogo falha na subida, em vez de aparecer como custo zero.

## Trade-offs

- **SQLite** nos dois serviços: persistência sem infraestrutura e migrações versionadas. Com várias instâncias, trocaria por Postgres.
- **SSE com barramento em memória:** basta com uma instância. Com várias, Redis pub/sub; o cliente já busca o estado de novo a cada evento.
- **FTS5 em vez de busca vetorial:** para oito artigos, texto com bm25 e remoção de acentos acerta e não custa nada.
- **Triagem e responder em duas chamadas:** a triagem barata decide antes de liberar tools e deixa a política em código entre as duas. Custa uma chamada a mais por turno.
- **Confiança heurística:** é uma fórmula, não um modelo calibrado. As evals medem o quanto ela acerta por faixa.
- **Resposta inteira em vez de palavra por palavra:** com a API real, o modelo escreve "vou verificar…" antes de cada tool e às vezes repete a resposta depois dela. Os passos aparecem ao vivo e o texto chega no fim do turno, já limpo. Custa a sensação de digitação; o funcionário nunca lê narração nem resposta dobrada.
- **Feriados fora do cálculo de prazo.**
- **Números da tela de login** são decorativos.

## O que faria com mais tempo

- Rodar as evals no CI a cada mudança de prompt, com piso por cenário.
- Medir a triagem no Haiku e o responder no Sonnet, que pode manter o acerto com menos custo.
- Calibrar a confiança com regressão sobre os resultados das evals.
- Feriados por cidade no cálculo de prazo.
- Notificar o analista por fila e medir o tempo até assumir.
- Busca semântica quando a central de ajuda crescer.

## Deploy

Dois serviços com Dockerfile próprio (`apps/web/Dockerfile` e `apps/tickets/Dockerfile`), cada um com volume persistente em `/data` para o SQLite.

- **Chaves:** a chave da Anthropic, o segredo da sessão e o token entre web e serviço de chamados ficam só nas variáveis da plataforma. Em produção, a web recusa subir com os segredos de desenvolvimento do `.env.example`.
- **Abuso e custo:**
  - limite por funcionário e por IP no chat e no login (token bucket no SQLite);
  - limite de 30 mensagens por conversa;
  - teto de tokens por chamada;
  - teto de gasto diário;
  - `DEMO_ACCESS_CODE` opcional, que exige um código na tela de login.
- **Cabeçalhos:** CSP, `frame-ancestors 'none'`, `nosniff` e `Referrer-Policy`.
