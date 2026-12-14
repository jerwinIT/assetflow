import type { Metadata } from "next";
import { Suspense } from "react";

import { AssistantPanel } from "@/components/assistant/assistant-panel";
import { isAssistantEnabled } from "@/server/ai/model-client";
import { requireOrgContext } from "@/server/context";
import { can } from "@/server/permissions";

export const metadata: Metadata = { title: "Assistant · AssetFlow" };

// AI assistant (Task 4.3): request → proposal → confirm or cancel. The page decides what to show;
// the Server Actions check the flag, the role and the organization again (the server is the authority).
export default function AssistantPage() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-8">
      {/* Same page width as the other screens, so titles line up; the content stays narrow, aligned left. */}
      <div className="flex w-full max-w-4xl flex-col gap-8">
        <header className="flex flex-col gap-2">
          <p className="kicker">Workspace</p>
          <h1 className="page-title">Assistant</h1>
          <p className="text-muted-foreground">
            Describe a change in plain words. The assistant proposes it, shows exactly what would change, and saves
            nothing until you confirm.
          </p>
        </header>
        <Suspense fallback={<div className="h-48 rounded-xl bg-raised" aria-hidden="true" />}>
          <AssistantGate />
        </Suspense>
      </div>
    </main>
  );
}

async function AssistantGate() {
  const ctx = await requireOrgContext();
  if (!isAssistantEnabled()) {
    return (
      <Panel testId="assistant-disabled" title="The assistant is turned off">
        It isn&apos;t available on this server right now. You can still add and edit assets as usual.
      </Panel>
    );
  }
  if (!can(ctx, "assistant:use")) {
    return (
      <Panel testId="assistant-forbidden" title="You can't use the assistant">
        Your role in this workspace doesn&apos;t include the assistant.
      </Panel>
    );
  }
  return <AssistantPanel />;
}

function Panel({ testId, title, children }: { testId: string; title: string; children: React.ReactNode }) {
  return (
    <section
      className="flex flex-col items-start gap-3 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
      data-testid={testId}
    >
      <h2 className="text-lg font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="max-w-[60ch] text-sm text-muted-foreground">{children}</p>
    </section>
  );
}
