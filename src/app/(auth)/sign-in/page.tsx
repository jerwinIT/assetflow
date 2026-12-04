import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthFrame, FormSkeleton } from "@/components/auth/auth-frame";
import { SignedOutOnly } from "@/components/auth/signed-out-only";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = { title: "Sign in · AssetFlow" };

export default function SignInPage() {
  return (
    <AuthFrame
      kicker="Welcome back"
      title="Sign in to AssetFlow"
      footer={
        <>
          New here?{" "}
          <Link href="/sign-up" className="text-mint underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton fields={2} />}>
        <SignedOutOnly>
          <SignInForm />
        </SignedOutOnly>
      </Suspense>
    </AuthFrame>
  );
}
