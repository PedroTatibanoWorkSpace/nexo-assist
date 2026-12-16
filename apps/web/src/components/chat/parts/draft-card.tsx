"use client";

import type { DraftSnapshot } from "@nexo/agent/message-parts";
import { policy } from "@nexo/core";
import { Check, CircleSlash, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import type { DraftStatus } from "@/conversation/chat-contract";
import { Button } from "../../ui/button";
import { cn } from "../../ui/class-names";
import { formatDue } from "../format-time";
import { PriorityDot } from "../status-dot";

export type DraftEdit = { title: string; description: string; category: string };

type DraftCardProps = {
  draftId: string;
  draft: DraftSnapshot;
  status: DraftStatus | undefined;
  isShortcutTarget: boolean;
  onConfirm: () => Promise<string | null>;
  onCancel: () => Promise<string | null>;
  onEdit: (edit: DraftEdit) => Promise<string | null>;
  now: Date;
};

export function DraftCard({
  draftId,
  draft,
  status,
  isShortcutTarget,
  onConfirm,
  onCancel,
  onEdit,
  now,
}: DraftCardProps) {
  const [isBusy, setBusy] = useState(false);
  const [isEditing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [edited, setEdited] = useState<DraftEdit | null>(null);
  const state = status?.status ?? "pending";
  const isPending = state === "pending";

  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setError(await action());
    setBusy(false);
  };

  useEffect(() => {
    if (!isShortcutTarget || !isPending || isEditing) {
      return;
    }
    const confirmOnShortcut = (event: KeyboardEvent) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        void run(onConfirm);
      }
    };
    window.addEventListener("keydown", confirmOnShortcut);
    return () => window.removeEventListener("keydown", confirmOnShortcut);
  });

  const isCreate = draft.kind === "create";
  const title = isCreate ? (edited?.title ?? draft.title) : draft.ticketTitle;
  const kindLabel = isCreate
    ? "Novo chamado"
    : draft.kind === "reopen"
      ? `Reabrir ${draft.ticketRef}`
      : `Complemento ao ${draft.ticketRef}`;

  return (
    <article
      aria-label={`Rascunho ${draftId}`}
      className={cn(
        "mt-2 overflow-hidden rounded-xl border border-line bg-white shadow-sm",
        state === "cancelled" && "opacity-60",
      )}
    >
      <div className="px-5 pt-4 pb-4">
        <header className="flex items-center justify-between text-[13px]">
          <span className="text-subtle">
            {kindLabel} <span className="mx-1 text-line">·</span> Rascunho{" "}
            <span className="font-mono">{draftId}</span>
          </span>
          <DraftState status={status} />
        </header>

        {isEditing && isCreate ? (
          <DraftEditor
            initial={{
              title,
              description: edited?.description ?? draft.description,
              category: edited?.category ?? categoryIdOf(draft.categoryLabel),
            }}
            isBusy={isBusy}
            onSave={(edit) =>
              run(async () => {
                const failure = await onEdit(edit);
                if (failure === null) {
                  setEdited(edit);
                  setEditing(false);
                }
                return failure;
              })
            }
            onDiscard={() => setEditing(false)}
          />
        ) : (
          <>
            <h3 className="mt-2 text-[17px] font-semibold text-ink">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-subtle">
              {isCreate ? (edited?.description ?? draft.description) : draft.note}
            </p>
            {isCreate ? (
              <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-3 border-t border-line pt-3 text-sm sm:grid-cols-[1fr_1.6fr_1fr]">
                <div>
                  <dt className="text-[13px] text-muted">Categoria</dt>
                  <dd className="mt-0.5 text-ink">
                    {edited ? labelOfCategory(edited.category) : draft.categoryLabel}
                  </dd>
                </div>
                <div>
                  <dt className="text-[13px] text-muted">Prioridade</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 text-ink">
                    <PriorityDot priority={draft.priority} />
                    <span className="font-medium">{draft.priorityLabel}</span>
                    <span className="text-subtle">
                      · resposta até {formatDue(draft.dueAt, now)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-[13px] text-muted">Afetados</dt>
                  <dd className="mt-0.5 text-ink">{draft.affectedLabel}</dd>
                </div>
              </dl>
            ) : null}
            {isCreate && draft.assumptions.length > 0 ? (
              <p className="mt-3 text-[13px] text-subtle">{draft.assumptions.join(" ")}</p>
            ) : null}
          </>
        )}
      </div>

      {isPending && !isEditing ? (
        <footer className="flex items-center gap-2 border-t border-line bg-surface px-3 py-2.5">
          <Button size="md" onClick={() => run(onConfirm)} disabled={isBusy}>
            {isBusy ? "Confirmando..." : "Confirmar"}
            <kbd className="rounded bg-white/20 px-1.5 py-0.5 font-sans text-[11px]">⌘↵</kbd>
          </Button>
          {isCreate ? (
            <Button variant="outline" onClick={() => setEditing(true)} disabled={isBusy}>
              <Pencil />
              Editar
            </Button>
          ) : null}
          <Button variant="ghost" onClick={() => run(onCancel)} disabled={isBusy}>
            Cancelar
          </Button>
        </footer>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="border-t border-line bg-danger-soft px-5 py-2.5 text-sm text-danger"
        >
          {error}
        </p>
      ) : null}
    </article>
  );
}

function DraftState({ status }: { status: DraftStatus | undefined }) {
  if (status?.status === "confirmed") {
    return (
      <span className="flex items-center gap-1.5 font-medium text-success-text">
        <Check className="size-3.5" />
        Chamado {status.ticketRef} criado
      </span>
    );
  }
  if (status?.status === "cancelled") {
    return (
      <span className="flex items-center gap-1.5 text-subtle">
        <CircleSlash className="size-3.5" />
        Cancelado
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 font-medium text-warning-text">
      <span className="size-1.5 rounded-full bg-warning" />
      Aguardando confirmação
    </span>
  );
}

function DraftEditor({
  initial,
  isBusy,
  onSave,
  onDiscard,
}: {
  initial: DraftEdit;
  isBusy: boolean;
  onSave: (edit: DraftEdit) => void;
  onDiscard: () => void;
}) {
  const [edit, setEdit] = useState(initial);
  const field =
    "w-full rounded-lg border border-line px-3 py-2 text-[15px] text-ink outline-none focus:border-primary focus:ring-4 focus:ring-primary-line/60";
  return (
    <form
      className="mt-3 space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(edit);
      }}
    >
      <label className="block text-[13px] text-muted">
        Título
        <input
          className={cn(field, "mt-1")}
          value={edit.title}
          onChange={(event) => setEdit({ ...edit, title: event.target.value })}
        />
      </label>
      <label className="block text-[13px] text-muted">
        Descrição
        <textarea
          rows={3}
          className={cn(field, "mt-1 resize-none")}
          value={edit.description}
          onChange={(event) => setEdit({ ...edit, description: event.target.value })}
        />
      </label>
      <label className="block text-[13px] text-muted">
        Categoria
        <select
          className={cn(field, "mt-1 bg-white")}
          value={edit.category}
          onChange={(event) => setEdit({ ...edit, category: event.target.value })}
        >
          {policy.categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={isBusy}>
          Salvar
        </Button>
        <Button type="button" variant="ghost" onClick={onDiscard}>
          Descartar
        </Button>
      </div>
    </form>
  );
}

function categoryIdOf(label: string): string {
  return policy.categories.find((category) => category.label === label)?.id ?? "other";
}

function labelOfCategory(id: string): string {
  return policy.categories.find((category) => category.id === id)?.label ?? id;
}
