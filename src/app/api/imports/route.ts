import { z } from "zod";

import { IMPORT_MAX_BYTES, type ImportPreviewResponse } from "@/lib/import";
import { getOrgContext } from "@/server/context";
import { GENERIC_ERROR, logServerError } from "@/server/errors";
import { FILE_MESSAGES } from "@/server/services/import-csv";
import { previewImport } from "@/server/services/import.service";

// CSV upload + preview (Task 3.2): the app's only Route Handler (CLAUDE.md → Server Actions vs
// Route Handlers). Thin: same-origin check → session/workspace → size limit → zod → service.
// Nothing is saved except the ImportJob that records the preview.

// Multipart framing (boundaries, part headers) on top of the file itself.
const MULTIPART_OVERHEAD = 64 * 1024;

const uploadSchema = z.object({
  file: z.instanceof(File, { message: "Choose a CSV file to upload." }),
});

export async function POST(request: Request) {
  // Server Actions get this check from Next.js; a Route Handler must do it itself (CSRF). Browsers
  // always send Origin on a fetch POST, so a missing one is refused too (Task 3.5) rather than
  // leaving the protection to the session cookie's SameSite setting.
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) {
    return reply(403, "This request didn't come from AssetFlow.");
  }

  const ctx = await getOrgContext();
  if (!ctx) return reply(401, "Your session has ended. Sign in again.");

  // Reject an oversized upload before reading the body (the file's real size is checked below).
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > IMPORT_MAX_BYTES + MULTIPART_OVERHEAD) return reply(413, FILE_MESSAGES.tooLarge);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return reply(400, "Upload a CSV file using the import form.");
  }

  const parsed = uploadSchema.safeParse({ file: formData.get("file") });
  if (!parsed.success) return reply(400, parsed.error.issues[0]?.message ?? "Choose a CSV file to upload.");
  const { file } = parsed.data;
  if (file.size > IMPORT_MAX_BYTES) return reply(413, FILE_MESSAGES.tooLarge);

  try {
    const result = await previewImport(ctx, {
      fileName: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    if (!result.ok) return reply(result.code === "FORBIDDEN" ? 403 : 400, result.message);
    return json(200, { ok: true, preview: result.data });
  } catch (error) {
    logServerError("import preview", error);
    return reply(500, GENERIC_ERROR);
  }
}

function reply(status: number, error: string) {
  return json(status, { ok: false, error });
}

function json(status: number, body: ImportPreviewResponse) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
