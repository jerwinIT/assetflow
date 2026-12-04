"use client";

import { Button } from "@/components/ui/button";

// Body for error.tsx boundaries: calm message, one clear action (docs/design.md §6).
// The error itself is never shown: details stay in the server logs.
export function ErrorState({ title, retry }: { title: string; retry: () => void }) {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center px-4 py-12">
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
