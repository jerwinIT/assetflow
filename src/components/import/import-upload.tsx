"use client";

import { useState, useTransition, type FormEvent } from "react";

import { FormAlert } from "@/components/forms/form-alert";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORY_LABEL } from "@/lib/assets";
import {
  IMPORT_COLUMNS,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  type ImportPreview,
  type ImportPreviewResponse,
} from "@/lib/import";

const GENERIC_ERROR = "The file couldn't be checked. Please try again in a moment.";
const TOO_LARGE = `The file is larger than ${IMPORT_MAX_BYTES / (1024 * 1024)} MB. Split it into smaller files.`;

// CSV upload → preview (Task 3.2). Posts the file to /api/imports and shows which rows are valid
// and which are not, with reasons. Nothing is saved here; confirming comes in Task 3.3.
export function ImportUpload() {
  const [error, setError] = useState<string>();
  const [preview, setPreview] = useState<ImportPreview>();
  const [pending, startTransition] = useTransition();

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
          setPreview(body.preview);
        } else show(body?.error ?? (response.status === 413 ? TOO_LARGE : GENERIC_ERROR));
      } catch {
        show(GENERIC_ERROR);
      }
    });
  }

  function show(message: string) {
    setPreview(undefined);
    setError(message);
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
        </div>
        <FormAlert message={error} />
        <div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Checking file…" : "Check file"}
          </Button>
        </div>
      </form>

      <div aria-live="polite">{preview ? <PreviewResult preview={preview} /> : null}</div>
    </div>
  );
}

function PreviewResult({ preview }: { preview: ImportPreview }) {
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

      {preview.invalid.length > 0 ? (
        <div className="flex flex-col gap-3">
          <h3 className="mono-label">Rows with problems (will not be imported)</h3>
          <div className="rounded-xl bg-raised inset-ring inset-ring-border">
            <Table data-testid="import-invalid-table">
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead className="mono-label">Row</TableHead>
                  <TableHead className="mono-label">Name</TableHead>
                  <TableHead className="mono-label">Problems</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.invalid.map((row) => (
                  <TableRow key={row.rowNumber} className="border-border hover:bg-raised-2 [&>td]:align-top">
                    <TableCell className="font-mono text-muted-foreground tabular-nums">{row.rowNumber}</TableCell>
                    <TableCell className="font-medium">{row.name ?? "—"}</TableCell>
                    <TableCell className="whitespace-normal">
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
