import type { Playbook, ScriptedReply } from "./scripted-model";
import { triageOutput } from "./triage-output";

const affectedAnswers: Array<[RegExp, "individual" | "team" | "company" | "unknown"]> = [
  [/^só eu/i, "individual"],
  [/minha equipe/i, "team"],
  [/toda a empresa/i, "company"],
  [/não sei/i, "unknown"],
];

export const demoPlaybook: Playbook = (message) => {
  const ref = /\b(INC|REQ)-\d{5}\b/.exec(message)?.[0] ?? null;
  const affected = affectedAnswers.find(([pattern]) => pattern.test(message))?.[1] ?? null;

  if (/analista|pessoa|humano/i.test(message)) {
    return reply({ intent: "talk_to_human", rationale: "Pediu para falar com um analista." }, []);
  }
  if (/férias|holerite|reembolso/i.test(message)) {
    return reply(
      { intent: "out_of_scope", outOfScopeArea: /reembolso/i.test(message) ? "finance" : "hr" },
      [],
    );
  }
  if (affected) {
    const sameDayCommitment = /reunião[^.]*/i.exec(message)?.[0] ?? null;
    return reply(
      {
        intent: "new_ticket",
        category: "network_vpn",
        type: "INC",
        affected,
        blocksWork: false,
        sameDayCommitment,
        rationale: "Respondeu quem é afetado no chamado de VPN.",
      },
      [
        {
          toolCalls: [
            {
              tool: "proposeTicketDraft",
              input: {
                title: "VPN não conecta no notebook, erro 809",
                description: `O notebook com Windows 11 não conecta na VPN e mostra o erro 809.${sameDayCommitment ? ` Precisa dela para a ${sameDayCommitment}.` : ""}`,
                type: "INC",
                category: "network_vpn",
                affected,
                blocksWork: false,
                hasWorkaround: null,
                sameDayCommitment,
                differentFrom: [],
              },
            },
          ],
        },
        {
          text: "Montei o rascunho com a prioridade calculada pelo prazo do service desk. Confira antes de eu criar.",
        },
      ],
    );
  }
  if (/vpn|809/i.test(message)) {
    return reply(
      {
        intent: "new_ticket",
        category: "network_vpn",
        type: "INC",
        rationale: "VPN com erro 809.",
      },
      [
        {
          toolCalls: [
            { tool: "searchHelpCenter", input: { query: "vpn erro 809" } },
            { tool: "findDuplicates", input: { category: "network_vpn" } },
          ],
        },
        {
          toolCalls: [
            {
              tool: "askOptions",
              input: {
                question: "Quem está sendo afetado?",
                options: ["Só eu", "Minha equipe", "Toda a empresa", "Não sei"],
                ticketRefs: [],
              },
            },
          ],
        },
        {
          text: "Não há chamado aberto sobre VPN, e o artigo do erro 809 vale só para Windows 10. O seu é Windows 11, então vou abrir um chamado.",
        },
      ],
    );
  }
  if (ref) {
    return reply({ intent: "ticket_status", ticketRef: ref, rationale: "Escolheu um chamado." }, [
      { toolCalls: [{ tool: "getMyTicket", input: { ref } }] },
      { toolCalls: [{ tool: "computeDeadline", input: { ref } }] },
      { text: "Esse é o andamento do chamado." },
    ]);
  }
  if (/status|chamado/i.test(message)) {
    return reply(
      { intent: "ticket_status", rationale: "Quer saber de um chamado sem dizer o número." },
      [
        { toolCalls: [{ tool: "listMyTickets", input: { status: "open" } }] },
        {
          toolCalls: [
            {
              tool: "askOptions",
              input: {
                question: "Sobre qual deles quer saber?",
                options: [],
                ticketRefs: ["INC-20311", "INC-20298", "REQ-10442"],
              },
            },
          ],
        },
        { text: "Você tem 3 chamados abertos." },
      ],
    );
  }
  if (/obrigad|valeu|resolveu/i.test(message)) {
    return reply({ intent: "smalltalk", rationale: "Agradeceu." }, [
      { text: "Por nada. Se precisar, é só chamar." },
    ]);
  }
  return reply({ intent: "question", rationale: "Dúvida de TI." }, [
    { toolCalls: [{ tool: "searchHelpCenter", input: { query: message } }] },
    { text: "Encontrei isto na central de ajuda. Se não resolver, me conte o que acontece." },
  ]);
};

function reply(
  triage: Parameters<typeof triageOutput>[0],
  steps: ScriptedReply["steps"],
): ScriptedReply {
  return { triage: triageOutput(triage), steps };
}
