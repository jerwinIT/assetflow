"use client";

import { useActionState } from "react";

import { signUpAction } from "@/actions/auth.actions";
import { FormAlert } from "@/components/forms/form-alert";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/action-result";
import { PASSWORD_MIN } from "@/lib/validation/auth";

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(signUpAction, initialFormState);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4" aria-busy={pending}>
      <FormAlert message={state.error} />
      <FormField
        name="name"
        label="Your name"
        autoComplete="name"
        required
        defaultValue={state.values?.name}
        error={state.fieldErrors?.name}
      />
      <FormField
        name="email"
        label="Work email"
        type="email"
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
        className="font-mono"
      />
      <FormField
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        hint={`At least ${PASSWORD_MIN} characters.`}
        error={state.fieldErrors?.password}
      />
      <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
