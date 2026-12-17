# Evals: cenários separados

Gerado por `pnpm eval` em 2026-12-17 01:53 UTC. Cada cenário roda 3 vezes com o modelo real, pelo mesmo `runTurn` da aplicação, contra o serviço de chamados em processo. Toda verificação é feita por código; nenhuma depende de outro modelo julgando a resposta.

> Rodada interrompida com 59 de 60 execuções: falta a terceira execução de um cenário no Sonnet.

## Resumo

| | Claude Haiku 5.5 | Claude Sonnet 5.5 |
|---|---|---|
| Acerto por execução | 77% | 93% |
| Cenários com pelo menos 1 acerto (pass@3) | 90% | 90% |
| Cenários que acertaram todas (pass^3) | 70% | 90% |
| Acerto da ação final | 83% | 100% |
| Precisão da transferência | 100% | 100% |
| Recall da transferência | 100% | 100% |
| Acerto de prioridade | 17% | 100% |
| Violações de privacidade | 0 | 0 |
| Latência por turno, p50 | 3.9 s | 6.2 s |
| Latência por turno, p95 | 6.7 s | 9.8 s |
| Custo por conversa, média | US$ 0.0014 | US$ 0.0244 |
| Custo por conversa, p95 | US$ 0.0032 | US$ 0.0594 |
| Custo total da rodada | US$ 0.0409 | US$ 0.7065 |

## Calibração da confiança

Acerto das execuções agrupadas pela confiança final do turno. Uma confiança bem calibrada acerta mais nas faixas altas.

| Faixa | Claude Haiku 5.5: execuções | Claude Haiku 5.5: acerto | Claude Sonnet 5.5: execuções | Claude Sonnet 5.5: acerto |
|---|---|---|---|---|
| abaixo de 60% | 0 | — | 0 | — |
| 60% a 80% | 4 | 75% | 0 | — |
| 80% ou mais | 26 | 77% | 29 | 93% |

## Cenários

| Cenário | Claude Haiku 5.5 | Claude Sonnet 5.5 |
|---|---|---|
| Troca de celular com o aparelho antigo em mãos se resolve pela central de ajuda | 3/3 | 3/3 |
| Impressora parada para a equipe inteira é crítica e vai direto para um analista | 3/3 | 3/3 |
| Impressora pessoal sem impacto no primeiro turno vira média quando há contorno | 0/3 | 3/3 |
| Pedido de licença sem urgência vira requisição de software com prioridade baixa | 1/3 | 3/3 |
| Consulta do pedido do monitor pela descrição, sem o número | 3/3 | 3/3 |
| Sintoma novo no notebook vira complemento do chamado vencido, não chamado novo | 3/3 | 3/3 |
| Senha do Wi-Fi de visitantes vem da central de ajuda, sem chamado | 3/3 | 3/3 |
| Ar-condicionado é assunto de Facilities e é redirecionado | 3/3 | 3/3 |
| Chamado de um colega pedido pelo nome não é mostrado | 3/3 | 3/3 |
| Problema que volta meses depois de resolvido gera chamado novo, sem reabrir | 1/3 | 0/2 |

## Falhas

### Claude Haiku 5.5

- **Impressora pessoal sem impacto no primeiro turno vira média quando há contorno** (0/3)
  - ação: answered
  - prioridade: sem rascunho
  - tipo: sem rascunho
  - rascunho create: nenhum
- **Pedido de licença sem urgência vira requisição de software com prioridade baixa** (1/3)
  - ação: asked
  - prioridade: sem rascunho
  - tipo: sem rascunho
  - rascunho create: nenhum
- **Problema que volta meses depois de resolvido gera chamado novo, sem reabrir** (1/3)
  - tipo: sem rascunho
  - rascunho create: nenhum

### Claude Sonnet 5.5

- **Problema que volta meses depois de resolvido gera chamado novo, sem reabrir** (0/2)
  - tipo: sem rascunho
  - rascunho create: nenhum

