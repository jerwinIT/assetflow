import { describe, expect, it } from "vitest";

import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS } from "@/lib/import";

import { FILE_MESSAGES, parseCsv, parseImportFile } from "./import-csv";

const bytes = (text: string) => new TextEncoder().encode(text);
const parse = (text: string, fileName = "assets.csv") => parseImportFile(fileName, bytes(text));

describe("parseCsv (RFC 4180)", () => {
  it("splits plain fields and rows with LF, CRLF and CR endings", () => {
    expect(parseCsv("a,b\r\nc,d\ne,f\rg,h")).toEqual({
      ok: true,
      records: [
        ["a", "b"],
        ["c", "d"],
        ["e", "f"],
        ["g", "h"],
      ],
    });
  });

  it("keeps commas, line breaks and escaped quotes inside quoted fields", () => {
    expect(parseCsv('name,notes\n"Acme, Inc.","line one\nline ""two"""\n')).toEqual({
      ok: true,
      records: [
        ["name", "notes"],
        ["Acme, Inc.", 'line one\nline "two"'],
      ],
    });
  });

  it("keeps empty fields, including a trailing one", () => {
    expect(parseCsv("a,,c,\n")).toEqual({ ok: true, records: [["a", "", "c", ""]] });
  });

  it("treats a quote inside an unquoted field as text", () => {
    expect(parseCsv('5" screen,x')).toEqual({ ok: true, records: [['5" screen', "x"]] });
  });

  it("rejects an unclosed quote, naming the row where it starts", () => {
    expect(parseCsv('a,b\n"open,c\nd,e')).toEqual({
      ok: false,
      message: 'Row 2: a quoted value is never closed (missing ").',
    });
  });

  it("rejects text after a closing quote", () => {
    const result = parseCsv('a\n"x"y');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/^Row 2: a quoted value must be followed/);
  });
});

describe("parseImportFile", () => {
  it("maps columns by header name, in any order and case, ignoring a byte-order mark", () => {
    const result = parse("﻿ Category ,NAME,Domain\r\nWebsite,Main site,example.com\r\n");
    expect(result).toEqual({
      ok: true,
      rows: [
        {
          rowNumber: 2,
          extraValues: 0,
          cells: { name: "Main site", domain: "example.com", category: "Website", status: "", assignee: "", notes: "" },
        },
      ],
    });
  });

  it("numbers rows like a spreadsheet and skips blank lines", () => {
    const result = parse("name,category\nA,Domain\n\n , \nB,Domain\n\n");
    expect(result.ok && result.rows.map((r) => [r.rowNumber, r.cells.name])).toEqual([
      [2, "A"],
      [5, "B"],
    ]);
  });

  it("counts values past the header's columns but tolerates trailing empty ones", () => {
    const result = parse("name,category\nA,Domain,,\nB,Domain,surprise\n");
    expect(result.ok && result.rows.map((r) => r.extraValues)).toEqual([0, 1]);
  });

  it("treats missing trailing values as empty", () => {
    const result = parse("name,category,notes\nA,Domain\n");
    expect(result.ok && result.rows[0].cells.notes).toBe("");
  });

  it("rejects a file that isn't named .csv", () => {
    expect(parse("name,category\nA,Domain", "assets.xlsx")).toEqual({ ok: false, message: FILE_MESSAGES.notCsv });
  });

  it("rejects an empty file and a header-only file", () => {
    expect(parse("")).toEqual({ ok: false, message: FILE_MESSAGES.empty });
    expect(parse("\n\n")).toEqual({ ok: false, message: FILE_MESSAGES.empty });
    expect(parse("name,category\n")).toEqual({ ok: false, message: FILE_MESSAGES.noRows });
    expect(parse("name,category\n\n,\n")).toEqual({ ok: false, message: FILE_MESSAGES.noRows });
  });

  it("rejects an oversized file", () => {
    const big = new Uint8Array(IMPORT_MAX_BYTES + 1).fill(0x61);
    expect(parseImportFile("assets.csv", big)).toEqual({ ok: false, message: FILE_MESSAGES.tooLarge });
  });

  it("accepts the row limit and rejects one row more", () => {
    const rows = (n: number) => `name,category\n${"A,Domain\n".repeat(n)}`;
    const atLimit = parse(rows(IMPORT_MAX_ROWS));
    expect(atLimit.ok && atLimit.rows.length).toBe(IMPORT_MAX_ROWS);
    expect(parse(rows(IMPORT_MAX_ROWS + 1))).toEqual({ ok: false, message: FILE_MESSAGES.tooManyRows });
  });

  it("rejects bytes that aren't UTF-8 text, and binary files", () => {
    expect(parseImportFile("assets.csv", new Uint8Array([0x6e, 0xff, 0xfe, 0x0a]))).toEqual({
      ok: false,
      message: FILE_MESSAGES.notText,
    });
    expect(parseImportFile("assets.csv", new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]))).toEqual({
      ok: false,
      message: FILE_MESSAGES.notText,
    });
  });

  it("rejects unknown, duplicate, unnamed and missing required columns", () => {
    const message = (text: string) => {
      const result = parse(text);
      return result.ok ? null : result.message;
    };
    expect(message("name,category,owner\nA,Domain,x")).toMatch(/^Unknown column "owner"\. Expected columns: name, domain/);
    expect(message("name,category,Name\nA,Domain,B")).toBe('The column "name" appears more than once.');
    expect(message("name,,category\nA,,Domain")).toMatch(/^Column 2 has no name\./);
    expect(message("name,domain\nA,a.com")).toMatch(/^Missing required column: category\./);
    expect(message("domain,notes\na.com,x")).toMatch(/^Missing required columns: name, category\./);
  });

  it("allows trailing empty header cells", () => {
    expect(parse("name,category,,\nA,Domain").ok).toBe(true);
  });

  it("reports a malformed quote as a file error", () => {
    expect(parse('name,category\n"A,Domain\n')).toEqual({
      ok: false,
      message: 'Row 2: a quoted value is never closed (missing ").',
    });
  });
});
