"use client";

import { useActionState } from "react";

import { signInAction } from "@/actions/auth.actions";
import { FormAlert } from "@/components/forms/form-alert";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/action-result";

export function SignInForm() {
  const [state, formAction, pending] = useActionState(signInAction, initialFormState);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4" aria-busy={pending}>
      <FormAlert message={state.error} />
      <FormField
        name="email"
        label="Email"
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
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
