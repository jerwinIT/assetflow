// Client-safe asset option lists and labels. They mirror the Prisma `AssetCategory` and
// `AssetStatus` enums (prisma/schema.prisma); client code can't import the Prisma client, so the
// values are repeated here. The asset service checks at compile time that they stay in sync.

export const ASSET_CATEGORIES = ["DOMAIN", "WEBSITE", "HOSTING", "SOCIAL_ACCOUNT", "OTHER"] as const;
export const ASSET_STATUSES = ["ACTIVE", "PENDING", "NEEDS_ATTENTION", "INACTIVE"] as const;

export type AssetCategoryValue = (typeof ASSET_CATEGORIES)[number];
export type AssetStatusValue = (typeof ASSET_STATUSES)[number];

export const CATEGORY_LABEL: Record<AssetCategoryValue, string> = {
  DOMAIN: "Domain",
  WEBSITE: "Website",
  HOSTING: "Hosting",
  SOCIAL_ACCOUNT: "Social account",
  OTHER: "Other",
};

export const STATUS_LABEL: Record<AssetStatusValue, string> = {
  ACTIVE: "Active",
  PENDING: "Pending",
  NEEDS_ATTENTION: "Needs attention",
  INACTIVE: "Inactive",
};
