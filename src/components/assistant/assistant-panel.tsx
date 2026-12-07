"use client";

import Link from "next/link";
import { useId, useState, useTransition, type FormEvent } from "react";

import {
  cancelProposalAction,
  confirmProposalAction,
  proposeAction,
  type ConfirmProposalState,
  type ProposeState,
} from "@/actions/assistant.actions";

import { FormAlert } from "@/components/forms/form-alert";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/format";
import { ASSISTANT_REQUEST_MAX } from "@/lib/validation/assistant";

type Proposal = Extract<ProposeState, { ok: true }>["proposal"];
type Confirmed = Extract<ConfirmProposalState, { ok: true }>["result"];

const GENERIC_ERROR = "Something went wrong on our side. Please try again in a moment.";

const ACTION_TITLE: Record<NonNullable<Proposal["action"]>, string> = {
  CREATE: "Create an asset",
  UPDATE: "Edit an asset",
  ARCHIVE: "Archive an asset",
  RESTORE: "Restore an asset",
  NONE: "No change",
};

const DONE_TEXT: Record<Confirmed["action"], string> = {
  CREATE: "Asset created.",
  UPDATE: "Asset updated.",
  ARCHIVE: "Asset archived.",
  RESTORE: "Asset restored.",
};

const FIELD_LABEL: Record<string, string> = {
  name: "Name",
  domain: "Domain",
  category: "Category",
  status: "Status",
  assigneeId: "Assignee",
  notes: "Notes",
  archived: "Archived",
};

const EXAMPLES = [
  "Mark example.com as needs attention",
  "Assign the Spring Launch site to Maya",
  "Add a website called Summer Promo at summer-promo.example",
];

// AI assistant screen (Task 4.3). Request → proposal (what would change, old → new) → Confirm or
// Cancel. Nothing changes until Confirm; the server re-checks everything then and sends only the
// proposal id. One proposal at a time, no chat history.
export function AssistantPanel() {
  const id = useId();
  const fieldId = `field-request-${id}`;
  const [text, setText] = useState("");
  const [requestError, setRequestError] = useState<string>();
  const [proposal, setProposal] = useState<Proposal>();
  const [decisionError, setDecisionError] = useState<string>();
  const [confirmed, setConfirmed] = useState<Confirmed>();
  const [cancelled, setCancelled] = useState(false);
  const [asking, startAsk] = useTransition();
  const [deciding, startDecide] = useTransition();

  function reset() {
    setRequestError(undefined);
    setProposal(undefined);
    setDecisionError(undefined);
    setConfirmed(undefined);
    setCancelled(false);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const request = text.trim();
    if (request === "") return setRequestError("Type a request for the assistant.");
    reset();

    startAsk(async () => {
      try {
        const result = await proposeAction(request);
        if (result.ok) setProposal(result.proposal);
        else setRequestError(result.fieldErrors?.request ?? result.error);
      } catch {
        setRequestError(GENERIC_ERROR);
      }
    });
  }

  function onConfirm(proposalId: string) {
    setDecisionError(undefined);
    startDecide(async () => {
      try {
        const result = await confirmProposalAction(proposalId);
        if (result.ok) {
          setConfirmed(result.result);
          setProposal(undefined);
          setText("");
        } else setDecisionError(result.error);
      } catch {
        setDecisionError(GENERIC_ERROR);
      }
    });
  }

  function onCancel(proposalId: string) {
    setDecisionError(undefined);
    startDecide(async () => {
      try {
        const result = await cancelProposalAction(proposalId);
        if (result.ok) {
          setProposal(undefined);
          setCancelled(true);
        } else setDecisionError(result.error);
      } catch {
        setDecisionError(GENERIC_ERROR);
      }
    });
  }

  const busy = asking || deciding;
  const proposalOpen = proposal?.status === "PROPOSED" && !decisionError;

  return (
    <div className="flex flex-col gap-8">
      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
        aria-busy={asking}
        data-testid="assistant-form"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor={fieldId} className="text-sm font-medium">
            Request
          </label>
          <Textarea
            id={fieldId}
            name="request"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={ASSISTANT_REQUEST_MAX}
            placeholder="Describe one change to one asset"
            aria-describedby={`${fieldId}-hint`}
            aria-invalid={requestError ? true : undefined}
            disabled={busy || proposalOpen}
            className="bg-raised-2"
          />
          <div id={`${fieldId}-hint`} className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
            <span>One change to one asset: create, edit, archive or restore.</span>
            <span className="font-mono tabular-nums">
              {text.length}/{ASSISTANT_REQUEST_MAX}
            </span>
          </div>
        </div>
        <FormAlert message={requestError} />
        <div>
          <Button type="submit" size="lg" disabled={busy || proposalOpen} data-testid="assistant-ask">
            {asking ? "Asking…" : "Ask the assistant"}
          </Button>
        </div>
      </form>

      <div aria-live="polite" className="flex flex-col gap-6">
        {confirmed ? (
          <Confirmation result={confirmed} onAgain={reset} />
        ) : proposal ? (
          <ProposalCard
            proposal={proposal}
            error={decisionError}
            deciding={deciding}
            onConfirm={() => onConfirm(proposal.id)}
            onCancel={() => onCancel(proposal.id)}
            onAgain={reset}
          />
        ) : cancelled ? (
          <p className="text-sm text-muted-foreground" data-testid="assistant-cancelled">
            Cancelled. Nothing was changed.
          </p>
        ) : asking ? null : (
          <Empty />
        )}
      </div>
    </div>
  );
}

function Empty() {
  return (
    <section className="flex flex-col gap-3" data-testid="assistant-empty">
      <h2 className="mono-label">Try something like</h2>
      <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        {EXAMPLES.map((example) => (
          <li key={example}>&ldquo;{example}&rdquo;</li>
        ))}
      </ul>
      <p className="max-w-[60ch] text-sm text-muted-foreground">
        The assistant only proposes the change. You see exactly what would change and nothing is saved until you
        confirm it.
      </p>
    </section>
  );
}

function ProposalCard({
  proposal,
  error,
  deciding,
  onConfirm,
  onCancel,
  onAgain,
}: {
  proposal: Proposal;
  error?: string;
  deciding: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onAgain: () => void;
}) {
  const confirmable = proposal.status === "PROPOSED";
  const fields = Object.keys(proposal.after ?? proposal.before ?? {});

  return (
    <section
      className="flex flex-col items-start gap-5 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
      data-testid="assistant-proposal"
      data-status={proposal.status}
    >
      <div className="flex flex-col gap-1">
        <p className="kicker">{confirmable ? "Proposed change" : "Can't be confirmed"}</p>
        <h2 className="text-lg font-semibold tracking-[-0.02em]" data-testid="assistant-action">
          {proposal.action ? ACTION_TITLE[proposal.action] : "No proposal"}
          {proposal.assetName ? (
            <>
              {": "}
              {proposal.assetId ? (
                <Link href={`/assets/${proposal.assetId}`} className="underline-offset-4 hover:underline">
                  {proposal.assetName}
                </Link>
              ) : (
                proposal.assetName
              )}
            </>
          ) : null}
        </h2>
      </div>

      {confirmable && fields.length > 0 ? (
        <div className="w-full rounded-xl bg-raised-2 inset-ring inset-ring-border">
          <Table data-testid="assistant-changes">
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="mono-label">Field</TableHead>
                <TableHead className="mono-label">{proposal.before ? "Current" : ""}</TableHead>
                <TableHead className="mono-label">{proposal.before ? "Proposed" : "Value"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fields.map((field) => (
                <TableRow key={field} className="border-border [&>td]:align-top" data-testid="assistant-change">
                  <TableCell className="text-muted-foreground">{FIELD_LABEL[field] ?? field}</TableCell>
                  <TableCell className="whitespace-normal text-muted-foreground">
                    {proposal.before ? <Value value={proposal.before[field]} /> : null}
                  </TableCell>
                  <TableCell className="whitespace-normal font-medium">
                    <Value value={proposal.after?.[field]} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {!confirmable && proposal.problem ? (
        <p className="max-w-[70ch] text-sm text-error-text" role="alert" data-testid="assistant-problem">
          {proposal.problem}
        </p>
      ) : null}

      <FormAlert message={error} />

      {confirmable && !error ? (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">
            Nothing has been saved yet. Confirm before{" "}
            <span className="font-mono">{formatDateTime(new Date(proposal.expiresAt))}</span>.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" size="lg" onClick={onConfirm} disabled={deciding} data-testid="assistant-confirm">
              {deciding ? "Working…" : "Confirm"}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={onCancel}
              disabled={deciding}
              data-testid="assistant-cancel"
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button type="button" variant="outline" onClick={onAgain} data-testid="assistant-again">
          Ask something else
        </Button>
      )}
    </section>
  );
}

function Value({ value }: { value: string | null | undefined }) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-muted-foreground">—</span>;
  }
  return <span className="line-clamp-3 break-words">{value}</span>;
}

function Confirmation({ result, onAgain }: { result: Confirmed; onAgain: () => void }) {
  return (
    <section
      className="flex flex-col items-start gap-4 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
      data-testid="assistant-success"
    >
      <p className="rounded-md bg-status-active-bg px-3 py-2 text-sm text-status-active">
        {DONE_TEXT[result.action]} The change is in the asset&apos;s history.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href={`/assets/${result.assetId}`}>View asset</Link>
        </Button>
        <Button type="button" size="lg" variant="outline" onClick={onAgain}>
          Ask something else
        </Button>
      </div>
    </section>
  );
}
