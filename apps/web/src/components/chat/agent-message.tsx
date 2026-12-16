import type { MessagePart, TicketSummary } from "@nexo/agent/message-parts";
import type { DecisionTrace, ToolStep } from "@nexo/core";
import type { DraftStatus } from "@/conversation/chat-contract";
import { ActionBadges } from "../decision/action-badges";
import { DecisionPanel } from "../decision/decision-panel";
import { ArticlesPart } from "./parts/articles-part";
import { DraftCard, type DraftEdit } from "./parts/draft-card";
import { OptionsPart } from "./parts/options-part";
import { TicketCardPart } from "./parts/ticket-card-part";
import { TicketChoicePart } from "./parts/ticket-choice-part";

export type AgentMessageActions = {
  isLatest: boolean;
  chosenAnswer: string | null;
  shortcutDraftId: string | null;
  drafts: Record<string, DraftStatus>;
  onAnswer: (text: string) => void;
  onDraftDecision: (draftId: string, decision: "confirm" | "cancel") => Promise<string | null>;
  onDraftEdit: (draftId: string, edit: DraftEdit) => Promise<string | null>;
};

type AgentMessageProps = AgentMessageActions & {
  text: string;
  parts: MessagePart[];
  steps: ToolStep[];
  trace: DecisionTrace | null;
  isStreaming: boolean;
  now: Date;
};

export function AgentMessage(props: AgentMessageProps) {
  const { text, parts, steps, trace, isStreaming, isLatest, chosenAnswer, now } = props;
  const cards = parts.filter((part) => part.type === "ticket_card");
  const options = parts.filter((part) => part.type === "options");
  const trailing = parts.filter((part) => part.type === "ticket_choice" || part.type === "draft");
  const articles = parts.filter((part) => part.type === "articles");
  const hasBubble = text !== "" || options.length > 0 || isStreaming;

  return (
    <div className="max-w-full">
      <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[13px] font-semibold text-ink">Nexo Assist</span>
        <ActionBadges steps={steps} isWorking={isStreaming} />
      </div>

      {cards.map((part) => (
        <TicketCardPart key={part.ticket.ref} ticket={part.ticket} now={now} />
      ))}

      {hasBubble ? (
        <div className="mt-2 w-fit max-w-[min(575px,100%)] rounded-xl border border-line bg-white px-4 py-3 text-[15px] leading-relaxed text-ink shadow-xs first:mt-0">
          {text ? <p className="whitespace-pre-line">{text}</p> : null}
          {isStreaming && text === "" ? (
            <p role="status" className="flex gap-1 py-1">
              <span className="sr-only">Escrevendo</span>
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="size-1.5 animate-pulse rounded-full bg-[#b3b8bf] motion-reduce:animate-none"
                  style={{ animationDelay: `${dot * 150}ms` }}
                />
              ))}
            </p>
          ) : null}
          {options.map((part) => (
            <OptionsPart
              key={part.options.join("|")}
              question={part.question}
              options={part.options}
              chosen={chosenAnswer}
              isActive={isLatest && !isStreaming && chosenAnswer === null}
              onChoose={props.onAnswer}
            />
          ))}
        </div>
      ) : null}

      {trailing.map((part) =>
        part.type === "ticket_choice" ? (
          <div key="choice">
            {part.question && !text ? (
              <p className="mt-2 text-[15px] text-ink">{part.question}</p>
            ) : null}
            <TicketChoicePart
              tickets={part.tickets}
              chosenRef={chosenRef(chosenAnswer, part.tickets)}
              isActive={isLatest && !isStreaming && chosenAnswer === null}
              onChoose={(ticket) => props.onAnswer(`${ticket.ref} · ${ticket.title}`)}
            />
          </div>
        ) : part.type === "draft" ? (
          <DraftCard
            key={part.draftId}
            draftId={part.draftId}
            draft={part.draft}
            status={props.drafts[part.draftId]}
            isShortcutTarget={props.shortcutDraftId === part.draftId}
            onConfirm={() => props.onDraftDecision(part.draftId, "confirm")}
            onCancel={() => props.onDraftDecision(part.draftId, "cancel")}
            onEdit={(edit) => props.onDraftEdit(part.draftId, edit)}
            now={now}
          />
        ) : null,
      )}

      {articles.map((part) => (
        <ArticlesPart key="articles" articles={part.articles} />
      ))}
      {trace ? <DecisionPanel trace={trace} /> : null}
    </div>
  );
}

function chosenRef(answer: string | null, tickets: TicketSummary[]): string | null {
  return tickets.find((ticket) => answer?.startsWith(ticket.ref))?.ref ?? null;
}
