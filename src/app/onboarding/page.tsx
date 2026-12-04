import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthFrame, FormSkeleton } from "@/components/auth/auth-frame";
import { WorkspaceForm } from "@/components/auth/workspace-form";
import { requireUser } from "@/server/context";
import { hasWorkspace } from "@/server/services/onboarding.service";

export const metadata: Metadata = { title: "Create your workspace · AssetFlow" };

export default function OnboardingPage() {
  return (
    <AuthFrame
      kicker="One more step"
      title="Create your workspace"
      description="A workspace holds your organization's assets. Only its members can see them."
    >
      <Suspense fallback={<FormSkeleton fields={1} />}>
        <OnboardingGate />
      </Suspense>
    </AuthFrame>
  );
}

// Signed out -> /sign-in (requireUser). Already in a workspace -> /dashboard.
async function OnboardingGate() {
  const user = await requireUser();
  if (await hasWorkspace(user.id)) redirect("/dashboard");
  return <WorkspaceForm />;
}
