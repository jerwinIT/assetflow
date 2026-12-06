import "server-only";

import {
  IMPORT_COLUMNS,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  IMPORT_REQUIRED_COLUMNS,
  type ImportColumn,
} from "@/lib/import";

// CSV file → data rows (Task 3.2). Pure: no database. A file-level problem (not CSV, too big,
// wrong header, no rows) rejects the whole file with one message; row-level problems are left to
// import-rows.ts. Parsing follows RFC 4180: quoted fields may hold commas, line breaks and "",
// rows end with CRLF, LF or CR, and a leading UTF-8 byte-order mark is ignored.

export type CsvDataRow = { rowNumber: number; cells: Record<ImportColumn, string>; extraValues: number };
export type ParsedImportFile = { ok: true; rows: CsvDataRow[] } | { ok: false; message: string };

export const FILE_MESSAGES = {
  notCsv: "Choose a .csv file.",
  tooLarge: `The file is larger than ${IMPORT_MAX_BYTES / (1024 * 1024)} MB. Split it into smaller files.`,
  notText: "This file isn't readable CSV text. Save it as \"CSV UTF-8\" and try again.",
  empty: "The file is empty.",
  noRows: "The file has a header but no rows to import.",
  tooManyRows: `The file has more than ${IMPORT_MAX_ROWS} rows. Split it into smaller files.`,
  expected: `Expected columns: ${IMPORT_COLUMNS.join(", ")}.`,
} as const;

export function isCsvFileName(fileName: string): boolean {
  return /\.csv$/i.test(fileName.trim());
}

export function parseImportFile(fileName: string, bytes: Uint8Array): ParsedImportFile {
  if (!isCsvFileName(fileName)) return fail(FILE_MESSAGES.notCsv);
  if (bytes.byteLength > IMPORT_MAX_BYTES) return fail(FILE_MESSAGES.tooLarge);

  const text = decodeUtf8(bytes);
  if (text === null) return fail(FILE_MESSAGES.notText);

  const parsed = parseCsv(text);
  if (!parsed.ok) return parsed;

  const [headerRecord, ...dataRecords] = parsed.records;
  if (!headerRecord || isBlank(headerRecord)) return fail(FILE_MESSAGES.empty);

  const header = mapHeader(headerRecord);
  if (!header.ok) return header;

  const rows: CsvDataRow[] = [];
  dataRecords.forEach((record, index) => {
    if (isBlank(record)) return; // blank lines (e.g. at the end of a spreadsheet export) are skipped
    const cells = Object.fromEntries(IMPORT_COLUMNS.map((c) => [c, ""])) as Record<ImportColumn, string>;
    for (const [column, position] of header.positions) cells[column] = record[position] ?? "";
    // Values past the header's last column (trailing empty ones are tolerated).
    const extraValues = record.slice(headerRecord.length).filter((v) => v.trim() !== "").length;
    rows.push({ rowNumber: index + 2, cells, extraValues });
  });

  if (rows.length === 0) return fail(FILE_MESSAGES.noRows);
  if (rows.length > IMPORT_MAX_ROWS) return fail(FILE_MESSAGES.tooManyRows);
  return { ok: true, rows };
}

// --- Steps -------------------------------------------------------------------------------------

function decodeUtf8(bytes: Uint8Array): string | null {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); // also drops a leading BOM
  } catch {
    return null;
  }
  // A NUL character means a binary file (e.g. an .xlsx renamed to .csv), not text.
  return text.includes("\u0000") ? null : text;
}

type CsvRecords = { ok: true; records: string[][] } | { ok: false; message: string };

export function parseCsv(text: string): CsvRecords {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let inQuotes = false;
  let quoteStartRow = 0;
  let afterClosingQuote = false;

  const endField = () => {
    record.push(field);
    field = "";
    afterClosingQuote = false;
  };
  const endRecord = () => {
    endField();
    records.push(record);
    record = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = false;
        afterClosingQuote = true;
      }
      continue;
    }

    if (char === ",") endField();
    else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      endRecord();
    } else if (afterClosingQuote) {
      return fail(`Row ${records.length + 1}: a quoted value must be followed by a comma or the end of the row.`);
    } else if (char === '"' && field === "") {
      inQuotes = true;
      quoteStartRow = records.length + 1;
    } else field += char;
  }

  if (inQuotes) return fail(`Row ${quoteStartRow}: a quoted value is never closed (missing ").`);
  // The last line usually has no line break; an empty final "record" is just the trailing newline.
  if (field !== "" || record.length > 0 || afterClosingQuote) endRecord();
  return { ok: true, records };
}

type HeaderMap = { ok: true; positions: [ImportColumn, number][] } | { ok: false; message: string };

function mapHeader(record: string[]): HeaderMap {
  const positions: [ImportColumn, number][] = [];
  const seen = new Set<string>();

  for (const [position, raw] of record.entries()) {
    const name = raw.trim().toLowerCase();
    if (name === "") {
      // Trailing empty header cells are common in spreadsheet exports; empty ones in between are not.
      if (record.slice(position).every((v) => v.trim() === "")) break;
      return fail(`Column ${position + 1} has no name. ${FILE_MESSAGES.expected}`);
    }
    if (!(IMPORT_COLUMNS as readonly string[]).includes(name)) {
      return fail(`Unknown column "${truncate(raw.trim(), 40)}". ${FILE_MESSAGES.expected}`);
    }
    if (seen.has(name)) return fail(`The column "${name}" appears more than once.`);
    seen.add(name);
    positions.push([name as ImportColumn, position]);
  }

  const missing = IMPORT_REQUIRED_COLUMNS.filter((c) => !seen.has(c));
  if (missing.length > 0) {
    return fail(`Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. ${FILE_MESSAGES.expected}`);
  }
  return { ok: true, positions };
}

function isBlank(record: string[]) {
  return record.every((value) => value.trim() === "");
}

function truncate(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function fail(message: string): { ok: false; message: string } {
  return { ok: false, message };
}
