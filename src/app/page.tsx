import { connection } from "next/server";
import { Suspense } from "react";

import { StatusPill, type AssetStatus } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getDatabaseStatus } from "@/server/services/health.service";

const statuses: AssetStatus[] = ["ACTIVE", "PENDING", "NEEDS_ATTENTION", "INACTIVE"];

// Placeholder home page. Shows the theme (docs/design.md) with theme tokens only,
// and the status line proves the app reaches the database at request time.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-4 py-12 sm:px-8">
      <header className="flex flex-col gap-2">
        <p className="kicker">Theme preview</p>
        <h1 className="page-title">AssetFlow</h1>
        <p className="max-w-[60ch] text-muted-foreground">
          One place to track your agency&apos;s domains, websites, and accounts.
        </p>
        <Suspense
          fallback={<p className="font-mono text-xs text-muted-foreground">Database: checking…</p>}
        >
          <DatabaseStatus />
        </Suspense>
      </header>

      <section aria-labelledby="buttons-heading" className="flex flex-col gap-3">
        <h2 id="buttons-heading" className="mono-label">
          Buttons
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button>Add asset</Button>
          <Button variant="outline">Import CSV</Button>
        </div>
      </section>

      <section aria-labelledby="card-heading" className="flex flex-col gap-3">
        <h2 id="card-heading" className="mono-label">
          Card
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Total assets</CardTitle>
            <CardDescription>Across all categories, excluding archived.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-display leading-none text-foreground tabular-nums">
              128
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="input-heading" className="flex flex-col gap-3">
        <h2 id="input-heading" className="mono-label">
          Input
        </h2>
        <div className="flex max-w-sm flex-col gap-1.5">
          <label htmlFor="demo-domain" className="text-sm font-medium">
            Domain
          </label>
          <Input
            id="demo-domain"
            name="domain"
            defaultValue="northwind-studio.example"
            aria-invalid="true"
            aria-describedby="demo-domain-error"
            className="font-mono"
          />
          <p id="demo-domain-error" className="text-sm text-error-text">
            An asset with this domain already exists.
          </p>
        </div>
      </section>

      <section aria-labelledby="status-heading" className="flex flex-col gap-3">
        <h2 id="status-heading" className="mono-label">
          Status pills
        </h2>
        <ul className="flex flex-wrap gap-2">
          {statuses.map((status) => (
            <li key={status}>
              <StatusPill status={status} />
            </li>
          ))}
          <li>
            <StatusPill status="ACTIVE" archived />
          </li>
        </ul>
      </section>

      <section aria-labelledby="table-heading" className="flex flex-col gap-3">
        <h2 id="table-heading" className="mono-label">
          Table
        </h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Domain</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Northwind Studio site</TableCell>
              <TableCell className="font-mono text-muted-foreground">northwind-studio.example</TableCell>
              <TableCell>
                <StatusPill status="NEEDS_ATTENTION" />
              </TableCell>
              <TableCell className="font-mono text-muted-foreground tabular-nums">
                2026-11-28
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </section>
    </main>
  );
}

async function DatabaseStatus() {
  await connection(); // render per request, never at build time
  const status = await getDatabaseStatus();
  return (
    <p className="font-mono text-xs text-muted-foreground" data-testid="db-status">
      Database: {status}
    </p>
  );
}
