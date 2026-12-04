import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        // docs/design.md section 4: same surface, border, focus ring and invalid state as Input.
        "flex field-sizing-content min-h-24 w-full min-w-0 rounded-md bg-raised px-3 py-2 text-base text-foreground inset-ring inset-ring-input transition-shadow duration-200 ease-brand outline-none placeholder:text-muted-foreground focus-visible:inset-ring-teal focus-visible:ring-3 focus-visible:ring-teal/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:inset-ring-destructive aria-invalid:focus-visible:ring-destructive/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
