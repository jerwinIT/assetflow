import { describe, expect, it } from "vitest";

import { IMPORT_COLUMNS, type ImportColumn } from "@/lib/import";

import { MESSAGES } from "./asset.service";
import type { CsvDataRow } from "./import-csv";
import { collectDomains, ROW_MESSAGES, validateImportRows, type ExistingDomains } from "./import-rows";

let nextRow = 2;
function row(cells: Partial<Record<ImportColumn, string>>, extraValues = 0): CsvDataRow {
  const empty = Object.fromEntries(IMPORT_COLUMNS.map((c) => [c, ""])) as Record<ImportColumn, string>;
  return { rowNumber: nextRow++, cells: { ...empty, ...cells }, extraValues };
}

const members = [
  { id: "u-ada", name: "Ada Admin", email: "ada@northwind.test" },
  { id: "u-grace", name: "Grace Member", email: "Grace@Northwind.test" },
];

function validate(rows: CsvDataRow[], existingDomains: ExistingDomains = new Map()) {
  return validateImportRows(rows, { members, existingDomains });
}

describe("validateImportRows", () => {
  it("accepts a valid row and parses it like the asset form", () => {
    nextRow = 2;
    const result = validate([
      row({
        name: "  Main site ",
        domain: "HTTPS://www.Example.com/",
        category: "Website",
        status: "Needs attention",
        assignee: "grace@northwind.test",
        notes: " Renew in May ",
      }),
    ]);
    expect(result.invalid).toEqual([]);
    expect(result.valid).toEqual([
      {
        rowNumber: 2,
        values: {
          name: "Main site",
          domain: "example.com",
          category: "WEBSITE",
          status: "NEEDS_ATTENTION",
          assigneeId: "u-grace",
          notes: "Renew in May",
        },
        assigneeName: "Grace Member",
      },
    ]);
  });

  it("accepts enum values and labels in any case, and defaults an empty status to Active", () => {
    const result = validate([
      row({ name: "A", category: "SOCIAL_ACCOUNT", status: "pending" }),
      row({ name: "B", category: "social account", status: "" }),
      row({ name: "C", category: "Social-Account", status: "NEEDS_ATTENTION" }),
    ]);
    expect(result.invalid).toEqual([]);
    expect(result.valid.map((r) => [r.values.category, r.values.status])).toEqual([
      ["SOCIAL_ACCOUNT", "PENDING"],
      ["SOCIAL_ACCOUNT", "ACTIVE"],
      ["SOCIAL_ACCOUNT", "NEEDS_ATTENTION"],
    ]);
  });

  it("stores empty domain, assignee and notes as null", () => {
    const [valid] = validate([row({ name: "A", category: "Other" })]).valid;
    expect(valid.values).toMatchObject({ domain: null, assigneeId: null, notes: null });
    expect(valid.assigneeName).toBeNull();
  });

  it("lists every problem of an invalid row, with its row number and name", () => {
    nextRow = 7;
    const result = validate([
      row({ name: "", domain: "not a domain", category: "Server", status: "Live", assignee: "eve@other.test" }, 1),
    ]);
    expect(result.valid).toEqual([]);
    expect(result.invalid).toEqual([
      {
        rowNumber: 7,
        name: null,
        reasons: [
          ROW_MESSAGES.extraValues,
          ROW_MESSAGES.category,
          ROW_MESSAGES.status,
          ROW_MESSAGES.assigneeNotMember("eve@other.test"),
          "Enter a name for the asset.",
          "Enter a domain like example.com, or leave it empty.",
        ],
      },
    ]);
  });

  it("requires a category and applies the form's length limits", () => {
    const result = validate([
      row({ name: "A" }),
      row({ name: "x".repeat(121), category: "Domain" }),
      row({ name: "B", category: "Domain", notes: "n".repeat(2001) }),
    ]);
    expect(result.invalid.map((r) => r.reasons)).toEqual([
      [ROW_MESSAGES.categoryRequired],
      ["Name must be 120 characters or fewer."],
      ["Notes must be 2000 characters or fewer."],
    ]);
    expect(result.invalid[1].name).toHaveLength(120);
  });

  it("flags domains this workspace already uses, saying when the asset is archived", () => {
    const existing: ExistingDomains = new Map([
      ["taken.com", { archived: false }],
      ["old.com", { archived: true }],
    ]);
    const result = validate(
      [
        row({ name: "A", domain: "https://taken.com", category: "Domain" }),
        row({ name: "B", domain: "www.old.com", category: "Domain" }),
        row({ name: "C", domain: "free.com", category: "Domain" }),
      ],
      existing,
    );
    expect(result.invalid.map((r) => r.reasons)).toEqual([[MESSAGES.domainTaken], [MESSAGES.domainTakenArchived]]);
    expect(result.valid.map((r) => r.values.domain)).toEqual(["free.com"]);
  });

  it("flags a domain repeated within the file on its later rows only", () => {
    nextRow = 2;
    const result = validate([
      row({ name: "A", domain: "dup.com", category: "Domain" }),
      row({ name: "B", domain: "WWW.DUP.COM/", category: "Website" }),
      row({ name: "C", category: "Other" }),
      row({ name: "D", category: "Other" }), // empty domains are never duplicates
    ]);
    expect(result.valid.map((r) => r.rowNumber)).toEqual([2, 4, 5]);
    expect(result.invalid).toEqual([{ rowNumber: 3, name: "B", reasons: [ROW_MESSAGES.duplicateInFile(2)] }]);
  });

  it("matches assignee emails without regard to case or spaces", () => {
    const [valid] = validate([row({ name: "A", category: "Other", assignee: "  ADA@northwind.TEST " })]).valid;
    expect(valid.values.assigneeId).toBe("u-ada");
  });
});

describe("collectDomains", () => {
  it("returns each normalized domain once", () => {
    expect(
      collectDomains([
        row({ domain: "https://www.A.com/" }),
        row({ domain: "a.com" }),
        row({ domain: "" }),
        row({ domain: "b.com" }),
      ]),
    ).toEqual(["a.com", "b.com"]);
  });
});
