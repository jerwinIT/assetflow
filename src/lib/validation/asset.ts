import { z } from "zod";

import { ASSET_CATEGORIES, ASSET_STATUSES } from "@/lib/assets";

// Client-safe zod schemas for asset forms. The server always re-validates (src/actions).
export const ASSET_NAME_MAX = 120;
export const ASSET_NOTES_MAX = 2000;
export const DOMAIN_MAX = 253;

// Domain rule (CLAUDE.md → Decisions, Task 1.1): normalize before saving AND comparing.
// trim → lowercase → strip protocol → strip leading "www." → strip trailing slashes.
// Empty or blank input becomes null (no domain, never a duplicate).
export function normalizeDomain(raw: string | null | undefined): string | null {
  const value = (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
  return value === "" ? null : value;
}

// After normalizing: a host with at least one dot and no spaces, optionally followed by a path.
const DOMAIN_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/;

const domain = z
  .string()
  .transform(normalizeDomain)
  .refine((value) => value === null || value.length <= DOMAIN_MAX, {
    message: `Domain must be ${DOMAIN_MAX} characters or fewer.`,
    abort: true,
  })
  .refine((value) => value === null || DOMAIN_PATTERN.test(value), {
    message: "Enter a domain like example.com, or leave it empty.",
  });

export const assetInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name for the asset.")
    .max(ASSET_NAME_MAX, `Name must be ${ASSET_NAME_MAX} characters or fewer.`),
  domain,
  category: z.enum(ASSET_CATEGORIES, { error: "Choose a category." }),
  status: z.enum(ASSET_STATUSES, { error: "Choose a status." }),
  // "" = unassigned. Membership in the organization is checked by the asset service.
  assigneeId: z
    .string()
    .trim()
    .max(100, "Choose someone from this workspace.")
    .transform((value) => (value === "" ? null : value)),
  notes: z
    .string()
    .trim()
    .max(ASSET_NOTES_MAX, `Notes must be ${ASSET_NOTES_MAX} characters or fewer.`)
    .transform((value) => (value === "" ? null : value)),
});

export const assetIdSchema = z.string().trim().min(1).max(100);

export type AssetInput = z.infer<typeof assetInputSchema>;

// The form fields an asset form posts, as raw strings (echoed back on failure).
export const ASSET_FORM_FIELDS = ["name", "domain", "category", "status", "assigneeId", "notes"] as const;
