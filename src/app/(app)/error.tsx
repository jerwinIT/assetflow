"use client";

import { ErrorState } from "@/components/error-state";

export default function ErrorBoundary({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorState title="We couldn't load your workspace" retry={retry} inShell />;
}
