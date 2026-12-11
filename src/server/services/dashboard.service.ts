import "server-only";

import type { OrgContext } from "@/server/context";
import { activityRepo } from "@/server/db/repositories/activity.repo";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { orgMembersRepo } from "@/server/db/repositories/membership.repo";
import { can } from "@/server/permissions";

import { toDashboardSummary, toRecentActivity, type DashboardSummary, type RecentActivityItem } from "./dashboard";

// Dashboard counts (Task 3.1): active assets of ctx's organization only (archived excluded).
// The organization scope comes from the repository, never from input.
export async function getDashboardSummary(ctx: OrgContext): Promise<DashboardSummary> {
  if (!can(ctx, "asset:view")) return toDashboardSummary([]);
  return toDashboardSummary(await assetRepo(ctx).countByStatusAndCategory());
}

export const NEEDS_ATTENTION_LIMIT = 8;
export const RECENT_ACTIVITY_LIMIT = 10;

export type NeedsAttentionItem = {
  id: string;
  name: string;
  domain: string | null;
  assigneeName: string | null;
  updatedAt: Date;
};

export type DashboardOverview = {
  summary: DashboardSummary;
  needsAttention: NeedsAttentionItem[];
  /** All active assets that need attention (the list shows at most NEEDS_ATTENTION_LIMIT). */
  needsAttentionTotal: number;
  unassigned: number;
  recentActivity: RecentActivityItem[];
};

const EMPTY_OVERVIEW: DashboardOverview = {
  summary: toDashboardSummary([]),
  needsAttention: [],
  needsAttentionTotal: 0,
  unassigned: 0,
  recentActivity: [],
};

// Dashboard built around attention (Task 7.2): counts, the assets that need attention, how many
// have nobody responsible, and the latest changes. Every read is scoped to ctx's organization by
// the repositories; archived assets are never listed or counted (activity on them still shows).
export async function getDashboardOverview(ctx: OrgContext): Promise<DashboardOverview> {
  if (!can(ctx, "asset:view")) return EMPTY_OVERVIEW;

  const assets = assetRepo(ctx);
  const [groups, attention, unassigned, activities, members] = await Promise.all([
    assets.countByStatusAndCategory(),
    assets.listNeedsAttention(NEEDS_ATTENTION_LIMIT),
    assets.countUnassigned(),
    activityRepo(ctx).listRecent(RECENT_ACTIVITY_LIMIT),
    orgMembersRepo(ctx).list(),
  ]);

  const summary = toDashboardSummary(groups);
  return {
    summary,
    needsAttention: attention.map((asset) => ({
      id: asset.id,
      name: asset.name,
      domain: asset.domain,
      assigneeName: asset.assignee?.name ?? null,
      updatedAt: asset.updatedAt,
    })),
    needsAttentionTotal: summary.byStatus.find((row) => row.key === "NEEDS_ATTENTION")?.count ?? 0,
    unassigned,
    recentActivity: toRecentActivity(activities, members),
  };
}
