import type { z } from "zod";

// What every Server Action returns to the UI (docs/architecture.md). No raw exceptions or stack
// traces reach the client. `values` echoes safe fields back so a failed form keeps its input.
export type FormState = {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export const initialFormState: FormState = { ok: false };

// First message per field, in the shape the forms render.
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    result[key] ??= issue.message;
  }
  return result;
}
