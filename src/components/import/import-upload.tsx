"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";

import { confirmImportAction } from "@/actions/import.actions";

import { FormAlert } from "@/components/forms/form-alert";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORY_LABEL } from "@/lib/assets";
import {
  IMPORT_COLUMNS,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  IMPORT_SAMPLE_PATH,
  type ImportConfirmed,
  type ImportConfirmState,
  type ImportInvalidRow,
  type ImportPreview,
  type ImportPreviewResponse,
} from "@/lib/import";

const GENERIC_ERROR = "The file couldn't be checked. Please try again in a moment.";
const TOO_LARGE = `The file is larger than ${IMPORT_MAX_BYTES / (1024 * 1024)} MB. Split it into smaller files.`;
const CONFIRM_ERROR = "The import couldn't be completed. Check the file again to start a new import.";

type ConfirmFailure = Extract<ImportConfirmState, { ok: false }>;

// CSV upload → preview (Task 3.2) → confirm (Task 3.3). Posts the file to /api/imports and shows
// which rows are valid and which are not, with reasons. Nothing is saved until the user presses
// Import; the server then saves the rows it stored at preview, all in one transaction.
export function ImportUpload() {
  const [error, setError] = useState<string>();
  const [preview, setPreview] = useState<ImportPreview>();
  const [confirmState, setConfirmState] = useState<ImportConfirmState>();
  const [pending, startTransition] = useTransition();
  const [confirming, startConfirm] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const file = formData.get("file");

    // Quick checks so an obvious mistake doesn't need an upload; the server checks again.
    if (!(file instanceof File) || file.name === "") return show("Choose a CSV file to upload.");
    if (file.size > IMPORT_MAX_BYTES) return show(TOO_LARGE);

    startTransition(async () => {
      try {
        const response = await fetch("/api/imports", { method: "POST", body: formData });
        const body = (await response.json().catch(() => null)) as ImportPreviewResponse | null;
        if (body?.ok) {
          setError(undefined);
          setConfirmState(undefined);
          setPreview(body.preview);
        } else show(body?.error ?? (response.status === 413 ? TOO_LARGE : GENERIC_ERROR));
      } catch {
        show(GENERIC_ERROR);
      }
    });
  }

  function show(message: string) {
    setPreview(undefined);
    setConfirmState(undefined);
    setError(message);
  }

  function onConfirm(importJobId: string) {
    startConfirm(async () => {
      try {
        setConfirmState(await confirmImportAction(importJobId));
      } catch {
        setConfirmState({ ok: false, error: CONFIRM_ERROR });
      }
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
        aria-busy={pending}
        data-testid="import-form"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="import-file" className="text-sm font-medium">
            CSV file
          </label>
          <input
            id="import-file"
            name="file"
            type="file"
            accept=".csv,text/csv"
            required
            aria-describedby="import-file-hint"
            className="text-sm text-muted-foreground file:mr-4 file:rounded-md file:border-0 file:bg-raised-2 file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground"
          />
          <p id="import-file-hint" className="text-xs text-muted-foreground">
            Up to {IMPORT_MAX_BYTES / (1024 * 1024)} MB and {IMPORT_MAX_ROWS} rows. Header row with the columns{" "}
            <span className="font-mono">{IMPORT_COLUMNS.join(", ")}</span> (name and category required). Assignee is
            a member&apos;s email; an empty status means Active.
          </p>
          <p className="text-xs text-muted-foreground">
            New here?{" "}
            <a
              href={IMPORT_SAMPLE_PATH}
              download
              className="text-mint underline-offset-4 hover:underline"
              data-testid="import-sample-link"
            >
              Download a sample CSV
            </a>{" "}
            with fictional assets, including a few invalid rows.
          </p>
        </div>
        <FormAlert message={error} />
        <div>
          <Button type="submit" size="lg" disabled={pending || confirming}>
            {pending ? "Checking file…" : "Check file"}
          </Button>
        </div>
      </form>

      <div aria-live="polite">
        {confirmState?.ok ? (
          <ImportSuccess result={confirmState.result} />
        ) : preview ? (
          <PreviewResult
            preview={preview}
            confirmFailure={confirmState?.ok === false ? confirmState : undefined}
            confirming={confirming}
            onConfirm={() => onConfirm(preview.importJobId)}
          />
        ) : null}
      </div>
    </div>
  );
}

function ImportSuccess({ result }: { result: ImportConfirmed }) {
  const one = result.skipped === 1;
  return (
    <section
      className="flex flex-col items-start gap-4 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
      data-testid="import-success"
    >
      <p className="rounded-md bg-status-active-bg px-3 py-2 text-sm text-status-active">
        Imported{" "}
        <span className="font-mono tabular-nums" data-testid="import-imported-count">
          {result.imported}
        </span>{" "}
        {result.imported === 1 ? "asset" : "assets"} from <span className="font-mono">{result.fileName}</span>.
      </p>
      {result.skipped > 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="import-skipped">
          {result.skipped} {one ? "row" : "rows"} with problems {one ? "was" : "were"} not imported. Fix{" "}
          {one ? "it" : "them"} in the file and import {one ? "it" : "them"} separately.
        </p>
      ) : null}
      <Button asChild size="lg">
        <Link href="/assets">View assets</Link>
      </Button>
    </section>
  );
}

function PreviewResult({
  preview,
  confirmFailure,
  confirming,
  onConfirm,
}: {
  preview: ImportPreview;
  confirmFailure?: ConfirmFailure;
  confirming: boolean;
  onConfirm: () => void;
}) {
  const count = preview.valid.length;
  return (
    <section className="flex flex-col gap-6" data-testid="import-preview">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">
          Preview of <span className="font-mono">{preview.fileName}</span>
        </h2>
        <p className="text-sm text-muted-foreground">
          <span className="font-mono text-foreground tabular-nums" data-testid="import-total">
            {preview.totalRows}
          </span>{" "}
          rows checked:{" "}
          <span className="font-mono text-foreground tabular-nums" data-testid="import-valid-count">
            {preview.valid.length}
          </span>{" "}
          ready to import,{" "}
          <span className="font-mono text-foreground tabular-nums" data-testid="import-invalid-count">
            {preview.invalid.length}
          </span>{" "}
          with problems. Nothing has been saved yet.
        </p>
      </div>

      {count > 0 ? (
        <div
          className="flex flex-col items-start gap-3 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
          data-testid="import-confirm-panel"
        >
          {confirmFailure ? (
            <>
              <FormAlert message={confirmFailure.error} />
              {confirmFailure.staleRows?.length ? (
                <ProblemTable rows={confirmFailure.staleRows} testId="import-stale-table" />
              ) : null}
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Import saves the {count} valid {count === 1 ? "row" : "rows"} as new assets, all at once.
                {preview.invalid.length > 0 ? " Rows with problems are skipped." : null}
              </p>
              <Button type="button" size="lg" onClick={onConfirm} disabled={confirming} data-testid="import-confirm">
                {confirming ? "Importing…" : `Import ${count} ${count === 1 ? "asset" : "assets"}`}
              </Button>
            </>
          )}
        </div>
      ) : null}

      {preview.invalid.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="mono-label">Rows with problems (will not be imported)</h3>
          <ProblemTable rows={preview.invalid} testId="import-invalid-table" />
        </div>
      ) : null}

      {preview.valid.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="mono-label">Ready to import</h3>
          <div className="rounded-xl bg-raised inset-ring inset-ring-border">
            <Table data-testid="import-valid-table">
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead className="mono-label">Row</TableHead>
                  <TableHead className="mono-label">Name</TableHead>
                  <TableHead className="mono-label">Domain</TableHead>
                  <TableHead className="mono-label">Category</TableHead>
                  <TableHead className="mono-label">Status</TableHead>
                  <TableHead className="mono-label">Assignee</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.valid.map(({ rowNumber, values, assigneeName }) => (
                  <TableRow key={rowNumber} className="border-border hover:bg-raised-2">
                    <TableCell className="font-mono text-muted-foreground tabular-nums">{rowNumber}</TableCell>
                    <TableCell className="font-medium">{values.name}</TableCell>
                    <TableCell className="font-mono text-muted-foreground">{values.domain ?? "—"}</TableCell>
                    <TableCell>{CATEGORY_LABEL[values.category]}</TableCell>
                    <TableCell>
                      <StatusPill status={values.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{assigneeName ?? "Unassigned"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground" data-testid="import-none-valid">
          No rows are ready to import. Fix the problems above and check the file again.
        </p>
      )}
    </section>
  );
}

function ProblemTable({ rows, testId }: { rows: ImportInvalidRow[]; testId: string }) {
  return (
    <div className="rounded-xl bg-raised inset-ring inset-ring-border">
      <Table data-testid={testId}>
        <TableHeader>
          <TableRow className="border-border">
            <TableHead className="mono-label">Row</TableHead>
            <TableHead className="mono-label">Name</TableHead>
            <TableHead className="mono-label">Problems</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.rowNumber} className="border-border hover:bg-raised-2 [&>td]:align-top">
              <TableCell className="font-mono text-muted-foreground tabular-nums">{row.rowNumber}</TableCell>
              <TableCell className="min-w-32 font-medium whitespace-normal">{row.name ?? "—"}</TableCell>
              <TableCell className="min-w-48 whitespace-normal">
                <ul className="flex flex-col gap-1 text-error-text">
                  {row.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
