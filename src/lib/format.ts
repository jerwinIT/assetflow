// Deterministic date formatting (UTC), so server-rendered output never depends on the server's
// locale or time zone. Shown in mono per docs/design.md.

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatDateTime(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
