"use client";

import { Button } from "@/components/ui/button";

// Body for error.tsx boundaries: calm message, one clear action (docs/design.md §6).
// The error itself is never shown: details stay in the server logs.
// `inShell`: inside the app shell the message sits where every page's title sits (top left of the
// page area); elsewhere (auth, onboarding) it stays centered on the screen.
export function ErrorState({ title, retry, inShell = false }: { title: string; retry: () => void; inShell?: boolean }) {
  return (
    <main
      id="main"
      className={
        inShell
          ? "mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-8"
          : "flex flex-1 flex-col items-center justify-center px-4 py-12"
      }
    >
      <div role="alert" className="flex max-w-sm flex-col items-start gap-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
        <p className="text-sm text-muted-foreground">
          Something went wrong on our side. Your data is safe. Please try again in a moment.
        </p>
        <Button onClick={retry}>Try again</Button>
      </div>
    </main>
  );
}
