import type { AssetInput } from "@/lib/validation/asset";

// CSV import (Task 3.2 preview, Task 3.3 confirm): limits, columns and the preview shape.
// Client-safe: the upload page shows the limits and renders the preview the route returns.

export const IMPORT_MAX_BYTES = 1024 * 1024; // 1 MB
export const IMPORT_MAX_ROWS = 1000; // data rows, header excluded
export const IMPORT_FILE_NAME_MAX = 200;

// Synthetic sample file for the public demo (Task 5.2), served from public/. 12 rows: 9 valid
// (every category and status) and 3 invalid, to show what the preview reports.
export const IMPORT_SAMPLE_PATH = "/samples/assetflow-sample.csv";

// Fixed header (no column mapping in the MVP). Order in the file doesn't matter; case and
// surrounding spaces are ignored. `assignee` holds a workspace member's email.
export const IMPORT_COLUMNS = ["name", "domain", "category", "status", "assignee", "notes"] as const;
export const IMPORT_REQUIRED_COLUMNS = ["name", "category"] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];

// Row numbers are spreadsheet rows: the header is row 1, the first data row is row 2.
export type ImportValidRow = {
  rowNumber: number;
  values: AssetInput; // parsed by assetInputSchema (domain normalized), assignee resolved to a user id
  assigneeName: string | null;
};

export type ImportInvalidRow = {
  rowNumber: number;
  name: string | null; // the row's name cell, to help find it in the file
  reasons: string[];
};

// Stored in ImportJob.preview; confirm (Task 3.3) reads it instead of a re-upload.
export type ImportPreviewData = {
  valid: ImportValidRow[];
  invalid: ImportInvalidRow[];
};

export type ImportPreview = ImportPreviewData & {
  importJobId: string;
  fileName: string;
  totalRows: number;
};

// What POST /api/imports returns.
export type ImportPreviewResponse = { ok: true; preview: ImportPreview } | { ok: false; error: string };

// Confirm (Task 3.3): what the confirm Server Action returns to the import page.
export type ImportConfirmed = { importJobId: string; fileName: string; imported: number; skipped: number };
export type ImportConfirmState =
  | { ok: true; result: ImportConfirmed }
  // staleRows: rows that were valid at preview but no longer are (nothing was imported).
  | { ok: false; error: string; staleRows?: ImportInvalidRow[] };
