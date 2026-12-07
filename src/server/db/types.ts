import "server-only";

// Model and enum types for the rest of src/server, so nothing outside src/server/db imports the
// generated Prisma client (ESLint no-restricted-imports).
export type {
  ActivityAction,
  AssetCategory,
  AssetStatus,
  AssistantAction,
  AssistantProposalStatus,
  Role,
} from "./generated/prisma/enums";
export type { Asset, AssetActivity, Organization } from "./generated/prisma/client";
