"use client";

import { useFormStatus } from "react-dom";

import { signOutAction } from "@/actions/auth.actions";
import { SignOutIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";

function SubmitButton({ quiet }: { quiet: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={quiet ? "ghost" : "outline"}
      disabled={pending}
      className={quiet ? "w-full justify-start gap-3 px-3 text-muted-foreground" : undefined}
    >
      {quiet && <SignOutIcon />}
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}

// `quiet` is the sidebar style (Task 7.1): a full-width ghost row with an icon.
export function SignOutButton({ quiet = false }: { quiet?: boolean }) {
  return (
    <form action={signOutAction}>
      <SubmitButton quiet={quiet} />
    </form>
  );
}
