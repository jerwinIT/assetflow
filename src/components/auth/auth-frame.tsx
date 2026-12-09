import Link from "next/link";

import { DemoNotice } from "@/components/demo-notice";

// Centered single-column frame for sign-in, sign-up, and onboarding.
export function AuthFrame({
  kicker,
  title,
  description,
  children,
  footer,
}: {
  kicker?: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <Link
          href="/"
          className="self-start font-mono text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          AssetFlow
        </Link>
        <header className="flex flex-col gap-2">
          {kicker ? <p className="kicker">{kicker}</p> : null}
          <h1 className="text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </header>
        {children}
        {footer ? <div className="text-sm text-muted-foreground">{footer}</div> : null}
        <DemoNotice />
      </div>
    </main>
  );
}

// Shown while the session check streams in (Cache Components: request reads sit in <Suspense>).
export function FormSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="h-4 w-20 rounded bg-raised" />
          <div className="h-11.5 rounded-md bg-raised" />
        </div>
      ))}
      <div className="mt-2 h-11.5 rounded-md bg-raised-2" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
