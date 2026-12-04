import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // docs/design.md section 4: raised background, line-2 inset border,
        // teal border + 3px teal ring on focus, red inset border when invalid.
        "h-10 w-full min-w-0 rounded-md bg-raised px-3 py-1 text-base text-foreground inset-ring inset-ring-input transition-shadow duration-200 ease-brand outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:inset-ring-teal focus-visible:ring-3 focus-visible:ring-teal/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:inset-ring-destructive aria-invalid:focus-visible:ring-destructive/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
