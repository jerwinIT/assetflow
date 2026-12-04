import "server-only";

// Model and enum types for the rest of src/server, so nothing outside src/server/db imports the
// generated Prisma client (ESLint no-restricted-imports).
export type { AssetCategory, AssetStatus, Role } from "./generated/prisma/enums";
export type { Asset, Organization } from "./generated/prisma/client";
