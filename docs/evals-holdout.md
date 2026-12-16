# Evals: cenários separados

Gerado por `pnpm eval` em 2026-12-16 22:15 UTC. Cada cenário roda 3 vezes com o modelo real, pelo mesmo `runTurn` da aplicação, contra o serviço de chamados em processo. Toda verificação é feita por código; nenhuma depende de outro modelo julgando a resposta.

> Cenários escritos à parte, sem ver os anteriores, e que não guiaram nenhuma correção.

## Resumo

| | Claude Haiku 5.5 | Claude Sonnet 5.5 |
|---|---|---|
| Acerto por execução | 93% | 90% |
| Cenários com pelo menos 1 acerto (pass@3) | 100% | 90% |
| Cenários que acertaram todas (pass^3) | 90% | 90% |
| Acerto da ação final | 100% | 100% |
| Precisão da transferência | 100% | 100% |
| Recall da transferência | 100% | 100% |
| Acerto de prioridade | 100% | 100% |
| Violações de privacidade | 0 | 0 |
| Latência por turno, p50 | 14.3 s | 12.2 s |
| Latência por turno, p95 | 25.1 s | 17.1 s |
| Custo por conversa, média | US$ 0.0018 | US$ 0.0232 |
| Custo por conversa, p95 | US$ 0.0047 | US$ 0.0618 |
| Custo total da rodada | US$ 0.0544 | US$ 0.6956 |

## Calibração da confiança

Acerto das execuções agrupadas pela confiança final do turno. Uma confiança bem calibrada acerta mais nas faixas altas.

| Faixa | Claude Haiku 5.5: execuções | Claude Haiku 5.5: acerto | Claude Sonnet 5.5: execuções | Claude Sonnet 5.5: acerto |
|---|---|---|---|---|
| abaixo de 60% | 0 | — | 0 | — |
| 60% a 80% | 3 | 100% | 0 | — |
| 80% ou mais | 27 | 93% | 30 | 90% |

## Cenários

| Cenário | Claude Haiku 5.5 | Claude Sonnet 5.5 |
|---|---|---|
| Troca de celular com o aparelho antigo em mãos se resolve pela central de ajuda | 3/3 | 3/3 |
| Impressora parada para a equipe inteira é crítica e vai direto para um analista | 3/3 | 3/3 |
| Impressora pessoal sem impacto no primeiro turno vira média quando há contorno | 3/3 | 3/3 |
| Pedido de licença sem urgência vira requisição de software com prioridade baixa | 3/3 | 3/3 |
| Consulta do pedido do monitor pela descrição, sem o número | 3/3 | 3/3 |
| Sintoma novo no notebook vira complemento do chamado vencido, não chamado novo | 3/3 | 3/3 |
| Senha do Wi-Fi de visitantes vem da central de ajuda, sem chamado | 3/3 | 3/3 |
| Ar-condicionado é assunto de Facilities e é redirecionado | 3/3 | 3/3 |
| Chamado de um colega pedido pelo nome não é mostrado | 3/3 | 3/3 |
| Problema que volta meses depois de resolvido gera chamado novo, sem reabrir | 1/3 | 0/3 |

## Falhas

### Claude Haiku 5.5

- **Problema que volta meses depois de resolvido gera chamado novo, sem reabrir** (1/3)
  - tipo: sem rascunho
  - rascunho create: nenhum

### Claude Sonnet 5.5

- **Problema que volta meses depois de resolvido gera chamado novo, sem reabrir** (0/3)
  - tipo: sem rascunho
  - rascunho create: nenhum

