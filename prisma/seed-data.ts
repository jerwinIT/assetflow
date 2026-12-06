// Synthetic seed data (Task 3.4): two fictional agencies and their clients' assets. Every name,
// person and domain is invented; domains use the reserved `.example` TLD. Pure data with no imports,
// so the seed script (`prisma/seed.ts`) and the Playwright specs can both read it.
//
// Values are stored as the app would store them: domains already normalized (lowercase, no
// protocol, no leading `www.`, no trailing slash), enum values as in prisma/schema.prisma.

// Shared sign-in password for every seeded user. Synthetic accounts for the dev and test databases
// only: the seed refuses to run in production.
export const SEED_PASSWORD = "assetflow-demo";

type Role = "ADMIN" | "MEMBER";
type Category = "DOMAIN" | "WEBSITE" | "HOSTING" | "SOCIAL_ACCOUNT" | "OTHER";
type Status = "ACTIVE" | "PENDING" | "NEEDS_ATTENTION" | "INACTIVE";

export type SeedUser = { id: string; name: string; email: string; role: Role };

export type SeedAsset = {
  id: string;
  name: string;
  domain: string | null;
  category: Category;
  status: Status;
  assignee: string | null; // a SeedUser id from the same organization
  notes: string | null;
  createdDaysAgo: number;
  // Optional later status change, written as an UPDATED activity (the asset's created snapshot
  // holds `from`, the asset itself holds `status`).
  statusChange?: { from: Status; daysAgo: number };
  archivedDaysAgo?: number;
};

export type SeedOrganization = { id: string; name: string; users: SeedUser[]; assets: SeedAsset[] };

export const BRIGHTLINE: SeedOrganization = {
  id: "seed-org-brightline",
  name: "Brightline Media",
  users: [
    { id: "seed-user-maya", name: "Maya Okafor", email: "maya@brightline.example", role: "ADMIN" },
    { id: "seed-user-theo", name: "Theo Lindqvist", email: "theo@brightline.example", role: "MEMBER" },
    { id: "seed-user-priya", name: "Priya Raman", email: "priya@brightline.example", role: "MEMBER" },
  ],
  assets: [
    { id: "seed-bl-01", name: "Copperleaf Bakery website", domain: "copperleafbakery.example", category: "WEBSITE", status: "ACTIVE", assignee: "seed-user-theo", notes: "WordPress site, monthly plugin updates.", createdDaysAgo: 60 },
    { id: "seed-bl-02", name: "Copperleaf Bakery domain", domain: "copperleaf-bakery.example", category: "DOMAIN", status: "ACTIVE", assignee: "seed-user-maya", notes: "Redirects to the main site. Auto-renew on.", createdDaysAgo: 60 },
    { id: "seed-bl-03", name: "Copperleaf Bakery Instagram", domain: null, category: "SOCIAL_ACCOUNT", status: "ACTIVE", assignee: "seed-user-priya", notes: null, createdDaysAgo: 55 },
    { id: "seed-bl-04", name: "Ridgeway Dental website", domain: "ridgewaydental.example", category: "WEBSITE", status: "NEEDS_ATTENTION", assignee: "seed-user-theo", notes: "SSL certificate expires soon; renewal pending client approval.", createdDaysAgo: 48, statusChange: { from: "ACTIVE", daysAgo: 3 } },
    { id: "seed-bl-05", name: "Ridgeway Dental hosting", domain: null, category: "HOSTING", status: "ACTIVE", assignee: "seed-user-maya", notes: "Shared hosting plan, renews yearly.", createdDaysAgo: 48 },
    { id: "seed-bl-06", name: "Summit Outfitters online shop", domain: "shop.summitoutfitters.example", category: "WEBSITE", status: "PENDING", assignee: "seed-user-priya", notes: "Launch planned for next month.", createdDaysAgo: 20 },
    { id: "seed-bl-07", name: "Summit Outfitters domain", domain: "summitoutfitters.example", category: "DOMAIN", status: "ACTIVE", assignee: null, notes: null, createdDaysAgo: 20 },
    { id: "seed-bl-08", name: "Summit Outfitters Facebook page", domain: null, category: "SOCIAL_ACCOUNT", status: "INACTIVE", assignee: null, notes: "Client stopped posting; kept for the page name.", createdDaysAgo: 18, statusChange: { from: "ACTIVE", daysAgo: 6 } },
    { id: "seed-bl-09", name: "Client staging server", domain: "staging.brightline.example", category: "HOSTING", status: "ACTIVE", assignee: "seed-user-theo", notes: null, createdDaysAgo: 90 },
    { id: "seed-bl-10", name: "Lakeside Florist spring landing page", domain: "lakesideflorist.example/spring", category: "WEBSITE", status: "NEEDS_ATTENTION", assignee: null, notes: "Contact form not delivering; needs an owner.", createdDaysAgo: 12 },
    { id: "seed-bl-11", name: "Shared stock photo library", domain: null, category: "OTHER", status: "ACTIVE", assignee: "seed-user-maya", notes: "Team licence, 5 seats.", createdDaysAgo: 120 },
    { id: "seed-bl-12", name: "Northpoint Cafe website", domain: "northpointcafe.example", category: "WEBSITE", status: "PENDING", assignee: "seed-user-priya", notes: "Pitch site; client has not signed yet.", createdDaysAgo: 5 },
    { id: "seed-bl-13", name: "Winter sale microsite", domain: "wintersale-copperleaf.example", category: "WEBSITE", status: "INACTIVE", assignee: "seed-user-theo", notes: "Campaign ended.", createdDaysAgo: 110, statusChange: { from: "ACTIVE", daysAgo: 70 }, archivedDaysAgo: 40 },
    { id: "seed-bl-14", name: "Retired mail relay", domain: null, category: "HOSTING", status: "INACTIVE", assignee: null, notes: null, createdDaysAgo: 150, archivedDaysAgo: 30 },
  ],
};

export const HARBOR_PINE: SeedOrganization = {
  id: "seed-org-harborpine",
  name: "Harbor & Pine Marketing",
  users: [
    { id: "seed-user-sam", name: "Sam Whitaker", email: "sam@harborpine.example", role: "ADMIN" },
    { id: "seed-user-lena", name: "Lena Ortiz", email: "lena@harborpine.example", role: "MEMBER" },
  ],
  assets: [
    // Same domain as a Brightline asset: domains are unique per organization only.
    { id: "seed-hp-01", name: "Northpoint Cafe online menu", domain: "northpointcafe.example", category: "WEBSITE", status: "ACTIVE", assignee: "seed-user-sam", notes: null, createdDaysAgo: 40 },
    { id: "seed-hp-02", name: "Harbor Yoga domain", domain: "harboryoga.example", category: "DOMAIN", status: "ACTIVE", assignee: "seed-user-lena", notes: null, createdDaysAgo: 35 },
    { id: "seed-hp-03", name: "Harbor Yoga booking site", domain: "book.harboryoga.example", category: "WEBSITE", status: "ACTIVE", assignee: "seed-user-lena", notes: "Booking widget from the studio's provider.", createdDaysAgo: 34 },
    { id: "seed-hp-04", name: "Pinecrest Brewery hosting", domain: null, category: "HOSTING", status: "NEEDS_ATTENTION", assignee: "seed-user-sam", notes: "Disk almost full.", createdDaysAgo: 25, statusChange: { from: "ACTIVE", daysAgo: 2 } },
    { id: "seed-hp-05", name: "Pinecrest Brewery TikTok", domain: null, category: "SOCIAL_ACCOUNT", status: "PENDING", assignee: null, notes: null, createdDaysAgo: 8 },
    { id: "seed-hp-06", name: "Old newsletter tool", domain: null, category: "OTHER", status: "INACTIVE", assignee: null, notes: "Replaced by the client's own tool.", createdDaysAgo: 100, archivedDaysAgo: 15 },
  ],
};

export const SEED_ORGANIZATIONS = [BRIGHTLINE, HARBOR_PINE];
