// Loading placeholder for the asset form pages.
export function FormSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="h-4 w-24 rounded bg-raised" />
          <div className="h-11.5 rounded-md bg-raised" />
        </div>
      ))}
      <div className="h-24 rounded-md bg-raised" />
      <span className="sr-only">Loading form…</span>
    </div>
  );
}
