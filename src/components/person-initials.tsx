import { initials } from "@/lib/initials";
import { cn } from "@/lib/utils";

// Small initials circle shown before a person's name (Task 7.3). Decorative: the name beside it
// is the text, so the circle is hidden from assistive tech.
export function PersonInitials({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-raised-2 font-mono text-[0.65rem] font-medium text-foreground inset-ring inset-ring-border",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
