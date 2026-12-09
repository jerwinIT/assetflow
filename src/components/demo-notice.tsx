// Public demo notice (Task 5.2), shown on the landing page and the sign-in, sign-up and
// onboarding screens. Anyone can sign up, so visitors are told not to enter real data.
export function DemoNotice() {
  return (
    <p
      className="rounded-md bg-raised px-3 py-2 text-xs text-muted-foreground inset-ring inset-ring-border"
      data-testid="demo-notice"
    >
      <span className="font-mono font-medium text-info-text">Demo</span> This is a public demo. Don&apos;t enter
      real data: use fictional names and emails.
    </p>
  );
}
