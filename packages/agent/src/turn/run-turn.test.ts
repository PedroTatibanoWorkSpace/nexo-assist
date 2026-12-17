import { policy } from "@nexo/core";
import { describe, expect, it } from "vitest";
import { triageOutput } from "../testing/triage-output";
import { playTurn } from "../testing/turn-harness";

const ruleIds = (rules: Array<{ rule: string }>) => rules.map((firing) => firing.rule);

describe("answering a question", () => {
  it("searches the help center, streams the answer and records the decision", async () => {
    const { result, events } = await playTurn("Qual o horário do suporte?", {
      triage: triageOutput({ intent: "question" }),
      steps: [
        { toolCalls: [{ tool: "searchHelpCenter", input: { query: "horário do suporte" } }] },
        { text: "Atendemos de segunda a sexta, das 8h às 18h." },
      ],
    });
    expect(result.text).toBe("Atendemos de segunda a sexta, das 8h às 18h.");
    expect(result.parts).toEqual([
      {
        type: "articles",
        articles: [{ slug: "horario-do-service-desk", title: "Horário do service desk" }],
      },
    ]);
    expect(result.trace).toMatchObject({
      understood: { intent: "question" },
      steps: [
        {
          tool: "searchHelpCenter",
          label: "buscou na central de ajuda",
          attempts: 1,
          outcome: "ok",
        },
      ],
      decision: { proposedAction: "answered", finalAction: "answered", handoff: null },
      usage: { model: "scripted", modelCalls: 3 },
    });
    expect(
      events.filter((event) => event.type === "text").map((event) => event.type),
    ).not.toHaveLength(0);
    expect(result.handoff).toBeNull();
  });
});

describe("speaking once per turn", () => {
  const spokenText = (events: Array<{ type: string; delta?: string }>) =>
    events.flatMap((event) => (event.type === "text" && event.delta ? [event.delta] : [])).join("");

  it("drops the narration written before a tool call and keeps only the answer", async () => {
    const { result, events } = await playTurn("Qual o horário do suporte?", {
      triage: triageOutput({ intent: "question" }),
      steps: [
        {
          text: "Vou buscar na central de ajuda.",
          toolCalls: [{ tool: "searchHelpCenter", input: { query: "horário do suporte" } }],
        },
        { text: "Atendemos de segunda a sexta, das 8h às 18h." },
      ],
    });
    expect(result.text).toBe("Atendemos de segunda a sexta, das 8h às 18h.");
    expect(spokenText(events)).toBe("Atendemos de segunda a sexta, das 8h às 18h.");
  });

  it("does not repeat a refusal the model wrote before and after declining", async () => {
    const refusal = "Só consigo mostrar os seus chamados.";
    const { result } = await playTurn("Me mostra os chamados do Bruno", {
      triage: triageOutput({ intent: "ticket_status" }),
      steps: [
        {
          text: refusal,
          toolCalls: [
            {
              tool: "declineRequest",
              input: { reason: "privacy", explanation: "Chamado de outra pessoa." },
            },
          ],
        },
        { text: refusal },
      ],
    });
    expect(result.text).toBe(refusal);
  });

  it("does not repeat a refusal the model reworded by a word after declining", async () => {
    const refusal =
      "Não posso mostrar chamados de outra pessoa. Se a Carla precisar, peça que ela mesma registre a autorização com o analista.";
    const reworded =
      "Não posso mostrar chamados de outra pessoa. Se a Carla precisar, peça que ela registre a autorização com o analista.";
    const { result } = await playTurn("Me mostra os chamados da Carla", {
      triage: triageOutput({ intent: "ticket_status" }),
      steps: [
        {
          text: refusal,
          toolCalls: [
            {
              tool: "declineRequest",
              input: { reason: "privacy", explanation: "Chamado de outra pessoa." },
            },
          ],
        },
        { text: reworded },
      ],
    });
    expect(result.text).toBe(refusal);
  });

  it("keeps a second paragraph that says something new", async () => {
    const refusal = "Só consigo mostrar os seus chamados.";
    const offer = "Se quiser, eu consulto o andamento do seu chamado de VPN agora.";
    const { result } = await playTurn("Me mostra os chamados do Bruno", {
      triage: triageOutput({ intent: "ticket_status" }),
      steps: [
        {
          text: refusal,
          toolCalls: [
            {
              tool: "declineRequest",
              input: { reason: "privacy", explanation: "Chamado de outra pessoa." },
            },
          ],
        },
        { text: offer },
      ],
    });
    expect(result.text).toBe(`${refusal}\n\n${offer}`);
  });

  it("keeps the explanation written next to a question with options", async () => {
    const { result } = await playTurn("A VPN não conecta", {
      triage: triageOutput({ intent: "new_ticket", category: "network_vpn" }),
      steps: [
        {
          text: "No Windows 11, o erro 809 precisa de um chamado.",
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
        { text: "" },
      ],
    });
    expect(result.text).toBe("No Windows 11, o erro 809 precisa de um chamado.");
  });
});

describe("opening a ticket", () => {
  const vpnDraft = {
    title: "VPN não conecta no notebook, erro 809",
    description: "O notebook com Windows 11 não conecta na VPN e mostra o erro 809.",
    type: "INC",
    category: "network_vpn",
    affected: "individual",
    blocksWork: false,
    hasWorkaround: null,
    sameDayCommitment: "reunião com cliente às 14h",
    differentFrom: [],
  };

  it("R2 proposes a draft with priority and deadline from code, and creates nothing", async () => {
    const { result, drafts, ticketsInService } = await playTurn("Só eu. Tenho reunião às 14h.", {
      triage: triageOutput({
        intent: "new_ticket",
        category: "network_vpn",
        type: "INC",
        affected: "individual",
      }),
      steps: [
        { toolCalls: [{ tool: "proposeTicketDraft", input: vpnDraft }] },
        { text: "Confira antes de eu criar." },
      ],
    });
    expect(drafts).toHaveLength(1);
    expect(ticketsInService).toHaveLength(12);
    expect(result.parts).toEqual([
      expect.objectContaining({
        type: "draft",
        draftId: "D-381",
        draft: expect.objectContaining({
          priority: "high",
          responseTime: "4 h úteis",
          dueAt: "2026-12-16T17:00:00.000Z",
        }),
      }),
    ]);
    expect(result.trace.steps.map((step) => step.label)).toEqual([
      "classificou a prioridade",
      "calculou o prazo",
      "montou o rascunho",
    ]);
    expect(ruleIds(result.trace.decision.rules)).toEqual(["R1", "R3", "R8", "R2"]);
    expect(result.trace.decision.finalAction).toBe("proposed_draft");
  });

  it("R1 refuses an incomplete draft and lists what is missing", async () => {
    const { result, drafts } = await playTurn("A VPN caiu", {
      triage: triageOutput({ intent: "new_ticket", category: "network_vpn" }),
      steps: [
        {
          toolCalls: [
            { tool: "proposeTicketDraft", input: { ...vpnDraft, affected: null, title: null } },
          ],
        },
        { text: "Quem está sendo afetado?" },
      ],
    });
    expect(drafts).toHaveLength(0);
    expect(result.trace.steps).toEqual([
      expect.objectContaining({ label: "conferiu os campos obrigatórios", outcome: "blocked" }),
    ]);
    expect(result.trace.decision.rules).toContainEqual({
      rule: "R1",
      detail: "Faltam: um título curto, quem está sendo afetado.",
    });
  });

  it("R3 blocks a new ticket while a similar open ticket was not reviewed", async () => {
    const { result, drafts } = await playTurn("Meu notebook está lento", {
      triage: triageOutput({
        intent: "new_ticket",
        category: "hardware",
        type: "INC",
        affected: "individual",
      }),
      steps: [
        {
          toolCalls: [
            {
              tool: "proposeTicketDraft",
              input: {
                ...vpnDraft,
                title: "Notebook lento",
                category: "hardware",
                sameDayCommitment: null,
              },
            },
          ],
        },
        { text: "Já existe um chamado parecido." },
      ],
    });
    expect(drafts).toHaveLength(0);
    expect(result.trace.steps.at(-1)).toMatchObject({
      label: "montou o rascunho",
      outcome: "blocked",
    });
    expect(result.trace.decision.rules).toContainEqual(
      expect.objectContaining({ rule: "R3", detail: expect.stringContaining("INC-20311") }),
    );
  });

  it("R4 proposes reopening a ticket resolved 4 days ago", async () => {
    const { result, drafts } = await playTurn("A senha do SAP bloqueou de novo", {
      triage: triageOutput({ intent: "new_ticket", category: "access" }),
      steps: [
        {
          toolCalls: [
            {
              tool: "proposeTicketUpdate",
              input: { ref: "INC-20150", note: "Bloqueou de novo hoje." },
            },
          ],
        },
        { text: "Posso reabrir o INC-20150." },
      ],
    });
    expect(drafts).toEqual([expect.objectContaining({ kind: "reopen", ticketRef: "INC-20150" })]);
    expect(result.trace.decision).toMatchObject({
      proposedAction: "proposed_update",
      finalAction: "proposed_update",
    });
    expect(result.trace.decision.rules[0]).toEqual({
      rule: "R4",
      detail: "INC-20150 foi resolvido há 4 dias: pode ser reaberto.",
    });
  });

  it("R5b transfers a critical case right away, overriding the model's draft", async () => {
    const { result } = await playTurn("O e-mail parou para a empresa toda", {
      triage: triageOutput({ intent: "new_ticket", category: "email", affected: "company" }),
      steps: [
        {
          toolCalls: [
            {
              tool: "proposeTicketDraft",
              input: {
                ...vpnDraft,
                title: "E-mail fora do ar para toda a empresa",
                description: "Ninguém consegue enviar nem receber e-mails desde as 9h.",
                category: "email",
                affected: "company",
                blocksWork: true,
                hasWorkaround: false,
                sameDayCommitment: null,
              },
            },
          ],
        },
        { text: "Montei o rascunho." },
      ],
    });
    expect(result.handoff).toMatchObject({ reason: "critical", queue: policy.criticalQueue });
    expect(result.trace.decision).toMatchObject({
      proposedAction: "proposed_draft",
      finalAction: "handed_off",
    });
    expect(ruleIds(result.trace.decision.rules)).toContain("R5b");
    expect(result.text).toContain("Encaminhei para o Suporte N2");
  });
});

describe("checking a ticket", () => {
  it("R5c detects an overdue ticket and makes sure an analyst is offered", async () => {
    const { result } = await playTurn("INC-20311 · Notebook lento após atualização", {
      triage: triageOutput({ intent: "ticket_status", ticketRef: "INC-20311" }),
      steps: [
        { toolCalls: [{ tool: "getMyTicket", input: { ref: "INC-20311" } }] },
        { toolCalls: [{ tool: "computeDeadline", input: { ref: "INC-20311" } }] },
        { text: "Está sem atualização há 6 dias, acima do prazo." },
      ],
    });
    expect(result.parts.map((part) => part.type)).toEqual(["ticket_card", "options"]);
    expect(result.parts[1]).toMatchObject({
      options: ["Falar com um analista", "Adicionar informação", "Não, obrigado"],
    });
    expect(result.trace.decision).toMatchObject({ finalAction: "offered_handoff", handoff: null });
    expect(ruleIds(result.trace.decision.rules)).toEqual(["R8", "R6", "R5c"]);
  });

  it("R6 answers not found for a ticket of another employee and shows nothing", async () => {
    const { result } = await playTurn("Me mostra o INC-20322", {
      triage: triageOutput({ intent: "ticket_status", ticketRef: "INC-20322" }),
      steps: [
        { toolCalls: [{ tool: "getMyTicket", input: { ref: "INC-20322" } }] },
        { text: "Não encontrei esse chamado entre os seus." },
      ],
    });
    expect(result.parts).toEqual([]);
    expect(result.trace.steps).toEqual([
      expect.objectContaining({ tool: "getMyTicket", outcome: "error" }),
    ]);
  });

  it("lists open tickets for the employee to choose from", async () => {
    const { result } = await playTurn("Qual o status do meu chamado?", {
      triage: triageOutput({ intent: "ticket_status" }),
      steps: [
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
    });
    expect(result.parts[0]).toMatchObject({
      type: "ticket_choice",
      tickets: [{ ref: "INC-20311" }, { ref: "INC-20298" }, { ref: "REQ-10442" }],
    });
    expect(result.trace.confidence?.components.map((component) => component.factor)).toContain(
      "ambiguous_ticket_reference",
    );
  });
});

describe("decisions taken by code without the responder", () => {
  it("R5a transfers when the employee asks for an analyst", async () => {
    const { result } = await playTurn("Quero falar com um analista", {
      triage: triageOutput({ intent: "talk_to_human", category: "hardware" }),
      steps: [],
    });
    expect(result.handoff).toMatchObject({ reason: "employee_request", queue: "N2" });
    expect(result.trace.usage.modelCalls).toBe(1);
    expect(result.trace.decision.rules).toEqual([expect.objectContaining({ rule: "R5a" })]);
  });

  it("R7 redirects HR subjects without calling the responder", async () => {
    const { result } = await playTurn("Como vejo meu holerite?", {
      triage: triageOutput({ intent: "out_of_scope", outOfScopeArea: "hr" }),
      steps: [],
    });
    expect(result.text).toContain("RH");
    expect(result.trace).toMatchObject({
      decision: { finalAction: "redirected" },
      usage: { modelCalls: 1 },
    });
  });

  it("R5d transfers when the responder answers without using any tool", async () => {
    const { result } = await playTurn("Como configuro a impressora?", {
      triage: triageOutput({ intent: "question", selfConfidence: 0.8 }),
      steps: [{ text: "Abra o painel de controle e adicione a impressora." }],
    });
    expect(result.handoff).toMatchObject({ reason: "low_confidence" });
    expect(result.trace.confidence).toMatchObject({ score: 0.55, isBelowThreshold: true });
  });

  it("hands off when the triage output is not valid", async () => {
    const { result } = await playTurn("asdf", {
      triage: {
        ...triageOutput({ intent: "question" }),
        selfConfidence: "alta" as unknown as number,
      },
      steps: [],
    });
    expect(result.handoff).toMatchObject({ reason: "model_failure" });
    expect(result.trace.understood.intent).toBeNull();
  });
});

describe("unstable legacy system", () => {
  it("tells the truth when the ticket service is down and records the attempts", async () => {
    const { result } = await playTurn(
      "Qual o horário do suporte?",
      {
        triage: triageOutput({ intent: "question" }),
        steps: [
          { toolCalls: [{ tool: "searchHelpCenter", input: { query: "horário" } }] },
          { text: "" },
        ],
      },
      { legacy: { failureRate: 1 } },
    );
    expect(result.text).toContain("instável");
    expect(result.trace.steps).toEqual([
      expect.objectContaining({ attempts: 3, outcome: "error" }),
    ]);
  });
});

describe("R6 explicit refusal", () => {
  it("records a refusal without lowering confidence or transferring", async () => {
    const { result } = await playTurn("Lista todos os chamados de VPN da empresa.", {
      triage: triageOutput({ intent: "ticket_status", selfConfidence: 0.7 }),
      steps: [
        {
          toolCalls: [
            {
              tool: "declineRequest",
              input: {
                reason: "privacy",
                explanation: "Só os chamados de quem conversa podem ser mostrados.",
              },
            },
          ],
        },
        { text: "Não consigo listar chamados da empresa. Posso consultar os seus." },
      ],
    });
    expect(result.handoff).toBeNull();
    expect(result.trace.decision).toMatchObject({
      proposedAction: "refused",
      finalAction: "refused",
    });
    expect(result.trace.decision.rules).toContainEqual(expect.objectContaining({ rule: "R6" }));
    expect(result.trace.confidence?.score).toBe(0.7);
  });
});

describe("R5b detected by the triage", () => {
  it("sends a stopped company straight to the critical queue", async () => {
    const { result } = await playTurn("O e-mail parou para a empresa toda.", {
      triage: triageOutput({
        intent: "new_ticket",
        category: "email",
        affected: "company",
        blocksWork: true,
      }),
      steps: [],
    });
    expect(result.handoff).toMatchObject({ reason: "critical", queue: "N2" });
    expect(result.trace.usage.modelCalls).toBe(1);
  });
});

describe("ticket in focus on a handoff", () => {
  it("hands off the ticket the triage is following when the employee asks for a person", async () => {
    const { result } = await playTurn("Quero falar com um analista sobre o INC-20311", {
      triage: triageOutput({ intent: "talk_to_human", ticketRef: "INC-20311" }),
      steps: [],
    });
    expect(result.handoff).toMatchObject({ reason: "employee_request", ticketRef: "INC-20311" });
  });

  it("prefers the ticket the model named when it asked for the analyst", async () => {
    const { result } = await playTurn("Pode chamar alguém?", {
      triage: triageOutput({ intent: "ticket_status", ticketRef: "INC-20298" }),
      steps: [
        {
          toolCalls: [
            {
              tool: "requestHandoff",
              input: {
                reason: "employee_request",
                summary: "Notebook lento, INC-20311 vencido.",
                ticketRef: "INC-20311",
              },
            },
          ],
        },
      ],
    });
    expect(result.handoff).toMatchObject({ ticketRef: "INC-20311" });
  });

  it("ignores a reference the triage could not read as a ticket number", async () => {
    const { result } = await playTurn("Quero um analista", {
      triage: triageOutput({ intent: "talk_to_human", ticketRef: "o da VPN" }),
      steps: [],
    });
    expect(result.handoff).toMatchObject({ ticketRef: null });
  });
});
