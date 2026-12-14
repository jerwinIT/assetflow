import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Mirrors the Prisma `AssetStatus` enum (prisma/schema.prisma). Client code
// can't import the Prisma client, so the values are repeated here.
export type AssetStatus = "ACTIVE" | "PENDING" | "NEEDS_ATTENTION" | "INACTIVE";

// Status → pill mapping, recorded in docs/design.md section 5.
// Every pill shows a text label; color is never the only signal.
const pills = {
  ACTIVE: { label: "Active", className: "bg-status-active-bg text-status-active" },
  PENDING: { label: "Pending", className: "bg-status-pending-bg text-status-pending" },
  NEEDS_ATTENTION: {
    label: "Needs attention",
    className: "bg-status-attention-bg text-status-attention",
  },
  INACTIVE: { label: "Inactive", className: "bg-status-archived-bg text-status-archived" },
} satisfies Record<AssetStatus, { label: string; className: string }>;

const archivedPill = {
  label: "Archived",
  className: "bg-status-archived-bg text-status-archived",
};

export function StatusPill({
  status,
  archived = false,
  className,
}: {
  status: AssetStatus;
  /** Archiving is separate from status; when set, the pill shows "Archived". */
  archived?: boolean;
  className?: string;
}) {
  const pill = archived ? archivedPill : pills[status];
  return (
    <Badge
      className={cn(
        "h-auto gap-1.5 rounded-full px-[0.55rem] py-[0.1rem] text-xs font-medium",
        pill.className,
        className,
      )}
    >
      {/* Status dot in the pill's own color (Task 7.3); decorative, the label is the signal. */}
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {pill.label}
    </Badge>
  );
}
