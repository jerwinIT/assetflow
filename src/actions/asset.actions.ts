"use server";

import { redirect } from "next/navigation";

import { toFieldErrors, type FormState } from "@/lib/action-result";
import { ASSET_FORM_FIELDS, assetIdSchema, assetInputSchema } from "@/lib/validation/asset";
import { requireOrgContext } from "@/server/context";
import { GENERIC_ERROR, logServerError, type ServiceResult } from "@/server/errors";
import { archiveAsset, createAsset, MESSAGES, restoreAsset, updateAsset } from "@/server/services/asset.service";

// Every action: 1. requireOrgContext() (session + membership) -> 2. zod -> 3. service (permission
// check, business rules, one transaction with the activity entry) -> redirect on success.
// organizationId is never read from the form; it comes from the session's membership.

export async function createAssetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireOrgContext();

  const raw = readAssetForm(formData);
  const parsed = assetInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values: raw };

  const result = await callService("asset.create", () => createAsset(ctx, parsed.data));
  if (!result.ok) return toFormState(result, raw);

  redirect(`/assets/${result.data.id}?saved=created`);
}

export async function updateAssetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireOrgContext();

  const raw = readAssetForm(formData);
  const id = assetIdSchema.safeParse(formData.get("assetId"));
  if (!id.success) return { ok: false, error: MESSAGES.notFound, values: raw };
  const parsed = assetInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values: raw };

  const result = await callService("asset.update", () => updateAsset(ctx, id.data, parsed.data));
  if (!result.ok) return toFormState(result, raw);

  redirect(`/assets/${result.data.id}?saved=${result.data.changed ? "updated" : "unchanged"}`);
}

export async function archiveAssetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireOrgContext();

  const id = assetIdSchema.safeParse(formData.get("assetId"));
  if (!id.success) return { ok: false, error: MESSAGES.notFound };

  const result = await callService("asset.archive", () => archiveAsset(ctx, id.data));
  if (!result.ok) return toFormState(result);

  redirect(`/assets/${result.data.id}?saved=archived`);
}

export async function restoreAssetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireOrgContext();

  const id = assetIdSchema.safeParse(formData.get("assetId"));
  if (!id.success) return { ok: false, error: MESSAGES.notFound };

  const result = await callService("asset.restore", () => restoreAsset(ctx, id.data));
  if (!result.ok) return toFormState(result);

  redirect(`/assets/${result.data.id}?saved=restored`);
}

// --- helpers ---------------------------------------------------------------------------------------

function readAssetForm(formData: FormData): Record<string, string> {
  return Object.fromEntries(
    ASSET_FORM_FIELDS.map((field) => [field, String(formData.get(field) ?? "")]),
  );
}

// Unexpected errors become the generic message; details stay in the server log.
async function callService<T>(where: string, run: () => Promise<ServiceResult<T>>): Promise<ServiceResult<T>> {
  try {
    return await run();
  } catch (error) {
    logServerError(where, error);
    return { ok: false, code: "UNEXPECTED", message: GENERIC_ERROR };
  }
}

function toFormState(
  failure: Extract<ServiceResult<unknown>, { ok: false }>,
  values?: Record<string, string>,
): FormState {
  return failure.fieldErrors
    ? { ok: false, fieldErrors: failure.fieldErrors, values }
    : { ok: false, error: failure.message, values };
}
