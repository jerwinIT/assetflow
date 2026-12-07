import type { ReactNode } from "react";

import { formatDateTime } from "@/lib/format";
import type { HistoryChange, HistoryEntry } from "@/server/services/asset-history";

// Asset activity history (Task 2.3), oldest first. Presentational only: the page loads the
// entries through the service layer. Per docs/design.md: mono timestamps, a hairline vertical
// rule, actor and change in the sans, old → new values in mono.

const ACTION_TEXT: Record<HistoryEntry["action"], string> = {
  CREATED: "created this asset",
  UPDATED: "edited this asset",
  ARCHIVED: "archived this asset",
  RESTORED: "restored this asset",
};

export function AssetHistory({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) {
    return (
      <p data-testid="history-empty" className="text-sm text-muted-foreground">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <ol data-testid="history-list" className="flex flex-col gap-6 border-l border-line-2 pl-5">
      {entries.map((entry) => (
        <li key={entry.id} data-testid="history-entry" data-action={entry.action} className="flex flex-col gap-1.5">
          <time
            dateTime={entry.at.toISOString()}
            className="font-mono text-xs text-muted-foreground tabular-nums"
          >
            {formatDateTime(entry.at)}
          </time>
          <p>
            <span className="font-medium">{entry.actorName}</span> {ACTION_TEXT[entry.action]}
            {entry.imported ? " by CSV import" : null}
            {entry.viaAssistant ? " via the assistant" : null}
          </p>
          {entry.changes.length > 0 ? (
            <ul className="flex flex-col gap-1 text-sm">
              {entry.changes.map((change) => (
                <li key={change.field} data-testid="history-change" className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-muted-foreground">{change.label}</span>
                  <ChangeValues action={entry.action} change={change} />
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function ChangeValues({ action, change }: { action: HistoryEntry["action"]; change: HistoryChange }) {
  // Creation lists the initial value only; edits show old → new.
  if (action === "CREATED") return <Value>{change.to}</Value>;
  return (
    <>
      <Value>{change.from}</Value>
      <span aria-hidden="true" className="text-muted-foreground">
        →
      </span>
      <span className="sr-only">changed to</span>
      <Value>{change.to}</Value>
    </>
  );
}

function Value({ children }: { children: ReactNode }) {
  if (children === null) return <span className="font-mono text-muted-foreground">None</span>;
  // Notes can be long (up to 2000 characters): clamp so one entry can't swamp the history.
  return <span className="line-clamp-3 max-w-[60ch] font-mono break-words whitespace-pre-wrap">{children}</span>;
}
