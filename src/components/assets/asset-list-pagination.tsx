import Link from "next/link";

import { Button } from "@/components/ui/button";
import { assetListHref, type AssetListQuery } from "@/lib/validation/asset-list";

type Props = { query: AssetListQuery; total: number; pageSize: number; pageCount: number; shown: number };

// "Showing 26–50 of 112" plus Previous / Next links that keep filters and sort.
export function AssetListPagination({ query, total, pageSize, pageCount, shown }: Props) {
  const first = (query.page - 1) * pageSize + 1;
  const last = first + shown - 1;
  const hasPrevious = query.page > 1;
  const hasNext = query.page < pageCount;

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <p className="font-mono text-sm text-muted-foreground tabular-nums" data-testid="assets-range">
        Showing {first}–{last} of {total}
      </p>
      {pageCount > 1 ? (
        <div className="flex items-center gap-2">
          <PageLink href={hasPrevious ? assetListHref(query, { page: query.page - 1 }) : null} label="Previous" />
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            Page {query.page} of {pageCount}
          </span>
          <PageLink href={hasNext ? assetListHref(query, { page: query.page + 1 }) : null} label="Next" />
        </div>
      ) : null}
    </nav>
  );
}

function PageLink({ href, label }: { href: string | null; label: string }) {
  if (!href) {
    return (
      <Button variant="outline" disabled>
        {label}
      </Button>
    );
  }
  return (
    <Button asChild variant="outline">
      <Link href={href}>{label}</Link>
    </Button>
  );
}
