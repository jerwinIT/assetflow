import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthFrame, FormSkeleton } from "@/components/auth/auth-frame";
import { SignedOutOnly } from "@/components/auth/signed-out-only";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata: Metadata = { title: "Create account · AssetFlow" };

export default function SignUpPage() {
  return (
    <AuthFrame
      kicker="Get started"
      title="Create your account"
      description="Then set up a workspace for your agency's assets."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/sign-in" className="text-mint underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton fields={3} />}>
        <SignedOutOnly>
          <SignUpForm />
        </SignedOutOnly>
      </Suspense>
    </AuthFrame>
  );
}
