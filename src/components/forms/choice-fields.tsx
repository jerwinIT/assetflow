import type * as React from "react";

import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";

// Select and textarea counterparts of FormField: label + control + inline error, wired with
// aria-invalid / aria-describedby (docs/design.md §4). The select is native, so it posts with the
// form, works without JavaScript and uses the platform picker on phones.

type FieldFrameProps = {
  name: string;
  label: string;
  error?: string;
  hint?: string;
  children: (ids: { id: string; describedBy?: string }) => React.ReactNode;
};

function FieldFrame({ name, label, error, hint, children }: FieldFrameProps) {
  const id = `field-${name}`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({ id, describedBy: describedBy || undefined })}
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

// Same surface, border, focus ring and invalid state as Input.
const selectClass =
  "h-11.5 w-full min-w-0 rounded-md bg-raised px-3 text-base text-foreground inset-ring inset-ring-input transition-shadow duration-200 ease-brand outline-none focus-visible:inset-ring-teal focus-visible:ring-3 focus-visible:ring-teal/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:inset-ring-destructive aria-invalid:focus-visible:ring-destructive/20 md:text-sm";

type SelectFieldProps = Omit<React.ComponentProps<"select">, "id" | "name" | "children"> & {
  name: string;
  label: string;
  options: readonly { value: string; label: string }[];
  /** Adds a first option with an empty value (e.g. "Unassigned", "Choose…"). */
  emptyOption?: string;
  error?: string;
  hint?: string;
};

export function SelectField({ name, label, options, emptyOption, error, hint, className, ...props }: SelectFieldProps) {
  return (
    <FieldFrame name={name} label={label} error={error} hint={hint}>
      {({ id, describedBy }) => (
        <select
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(selectClass, className)}
          {...props}
        >
          {emptyOption !== undefined ? <option value="">{emptyOption}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldFrame>
  );
}

type TextareaFieldProps = Omit<React.ComponentProps<typeof Textarea>, "id" | "name"> & {
  name: string;
  label: string;
  error?: string;
  hint?: string;
};

export function TextareaField({ name, label, error, hint, ...props }: TextareaFieldProps) {
  return (
    <FieldFrame name={name} label={label} error={error} hint={hint}>
      {({ id, describedBy }) => (
        <Textarea
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...props}
        />
      )}
    </FieldFrame>
  );
}
