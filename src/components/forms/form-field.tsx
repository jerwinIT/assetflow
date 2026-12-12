import { useId } from "react";
import type * as React from "react";

import { Input } from "@/components/ui/input";

type FormFieldProps = Omit<React.ComponentProps<typeof Input>, "id" | "name"> & {
  name: string;
  label: string;
  error?: string;
  hint?: string;
  /** Keep the label for assistive tech only (compact toolbars, e.g. the asset filter bar). */
  hideLabel?: boolean;
};

// Label + input + inline error, wired with aria-invalid / aria-describedby (docs/design.md §4).
export function FormField({ name, label, error, hint, hideLabel = false, className, ...props }: FormFieldProps) {
  // Unique per rendered field (Task 3.5): Next keeps an earlier route's form in the DOM (hidden)
  // after client-side navigation, so a fixed `field-${name}` id could point a label at that form.
  const id = `field-${name}-${useId()}`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium"}>
        {label}
      </label>
      <Input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={["h-11.5", className].filter(Boolean).join(" ")}
        {...props}
      />
      {hint && !error ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-error-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
