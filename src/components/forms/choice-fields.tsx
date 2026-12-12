"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

// Select and textarea counterparts of FormField: label + control + inline error, wired with
// aria-invalid / aria-describedby (docs/design.md §4).

type FieldFrameProps = {
  name: string;
  label: string;
  error?: string;
  hint?: string;
  hideLabel?: boolean;
  children: (ids: { id: string; describedBy?: string }) => ReactNode;
};

function FieldFrame({ name, label, error, hint, hideLabel = false, children }: FieldFrameProps) {
  // Unique per rendered field (Task 3.5); see FormField.
  const id = `field-${name}-${useId()}`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium"}>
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

// Radix items can't use "" as a value, so an "empty" choice (e.g. Unassigned) uses this sentinel
// inside the menu and is posted as "".
const EMPTY = "__empty__";

type SelectFieldProps = {
  name: string;
  label: string;
  options: readonly { value: string; label: string }[];
  defaultValue?: string;
  /** Shown while nothing is chosen (e.g. "Choose a category…"). */
  placeholder?: string;
  /** Adds a selectable first option that posts "" (e.g. "Unassigned"). */
  emptyOption?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  /** Keep the label for assistive tech only (compact toolbars, e.g. the asset filter bar). */
  hideLabel?: boolean;
  /** Extra classes for the trigger (e.g. a compact height). */
  triggerClassName?: string;
  /** Called after the user picks a value ("" for the empty option). */
  onValueChange?: (value: string) => void;
};

// shadcn Select (Radix). The value is posted through a plain hidden input, so the Server Action
// reads it from FormData like any other field, and "" means "nothing chosen".
export function SelectField({
  name,
  label,
  options,
  defaultValue = "",
  placeholder,
  emptyOption,
  error,
  hint,
  disabled,
  hideLabel,
  triggerClassName,
  onValueChange,
}: SelectFieldProps) {
  const [value, setValue] = useState(defaultValue);
  const selected = value === "" ? (emptyOption !== undefined ? EMPTY : "") : value;

  return (
    <FieldFrame name={name} label={label} error={error} hint={hint} hideLabel={hideLabel}>
      {({ id, describedBy }) => (
        <>
          <Select
            value={selected}
            onValueChange={(next) => {
              const posted = next === EMPTY ? "" : next;
              setValue(posted);
              onValueChange?.(posted);
            }}
            disabled={disabled}
          >
            <SelectTrigger id={id} className={triggerClassName} aria-invalid={error ? true : undefined} aria-describedby={describedBy}>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
              {emptyOption !== undefined ? <SelectItem value={EMPTY}>{emptyOption}</SelectItem> : null}
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input type="hidden" name={name} value={value} />
        </>
      )}
    </FieldFrame>
  );
}

type TextareaFieldProps = Omit<ComponentProps<typeof Textarea>, "id" | "name"> & {
  name: string;
  label: string;
  error?: string;
  hint?: string;
};

export function TextareaField({ name, label, error, hint, ...props }: TextareaFieldProps) {
  return (
    <FieldFrame name={name} label={label} error={error} hint={hint}>
      {({ id, describedBy }) => (
        <Textarea id={id} name={name} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...props} />
      )}
    </FieldFrame>
  );
}
