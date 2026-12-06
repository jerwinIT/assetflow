import "server-only";

import type { OrgContext } from "@/server/context";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { can } from "@/server/permissions";

import { toDashboardSummary, type DashboardSummary } from "./dashboard";

// Dashboard counts (Task 3.1): active assets of ctx's organization only (archived excluded).
// The organization scope comes from the repository, never from input.
export async function getDashboardSummary(ctx: OrgContext): Promise<DashboardSummary> {
  if (!can(ctx, "asset:view")) return toDashboardSummary([]);
  return toDashboardSummary(await assetRepo(ctx).countByStatusAndCategory());
}
