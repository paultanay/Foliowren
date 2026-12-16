import { useRef, useState } from "react";
import { Key, RefreshCw, Shield, User } from "lucide-react";
import {
  useListAuditLogs,
  type AuditLog,
} from "@business-shield/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const PAGE_SIZE = 25;

function actorFor(log: AuditLog) {
  const metadata = "metadata" in log ? log.metadata : null;
  const actor =
    metadata && typeof metadata === "object" && "actor" in metadata
      ? metadata.actor
      : null;
  if (actor === "api_key") return { label: "API key", Icon: Key };
  if (actor === "session") return { label: "Browser session", Icon: User };
  return { label: "Source unknown", Icon: Shield };
}

function AuditEvent({ log }: { log: AuditLog }) {
  const { label, Icon } = actorFor(log);
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-4">
      <div className="min-w-0 space-y-2 text-sm [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{log.action}</span>
          <Badge variant="secondary">
            {log.resource}
            {log.resourceId && " #" + log.resourceId}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <Icon aria-hidden="true" size={15} />
          {label}
          {log.ipAddress && <span>· {log.ipAddress}</span>}
        </div>
      </div>
      <time dateTime={log.createdAt} className="text-sm text-muted-foreground">
        {new Date(log.createdAt).toLocaleString()}
      </time>
    </li>
  );
}

export function AuditLogsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const searchInput = useRef<HTMLInputElement>(null);
  function showPage(next: number) {
    setPage(next);
    searchInput.current?.focus();
  }
  // Fetch one extra row so an exact multiple of the page size has no empty next page.
  const { data, isError, isFetching, refetch } = useListAuditLogs({
    limit: PAGE_SIZE + 1,
    offset: page * PAGE_SIZE,
  });
  const rows = data?.slice(0, PAGE_SIZE) ?? [];
  const query = search.trim().toLowerCase();
  const filtered = rows.filter((log) =>
    [
      log.action,
      log.resource,
      log.resourceId,
      log.ipAddress,
      actorFor(log).label,
    ].some((value) => value?.toLowerCase().includes(query)),
  );
  const hasNext = data && data.length > PAGE_SIZE;
  return (
    <AppLayout>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-8">
        <PageHeader
          title="Audit log"
          description="Selected account events, newest first. Times use your local time zone. Older entries may lack a source."
          actions={
            <Button
              variant="outline"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              <RefreshCw size={16} />
              {isFetching ? "Loading…" : "Refresh"}
            </Button>
          }
        />
        <Card>
          <CardHeader className="gap-2">
            <Label htmlFor="event-search">Search this page</Label>
            <Input
              id="event-search"
              ref={searchInput}
              type="search"
              placeholder="Action, ID, IP or source"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {data && !isError && (
              <p role="status" className="text-sm text-muted-foreground">
                Showing {filtered.length} of {rows.length} events on page{" "}
                {page + 1}.
              </p>
            )}
          </CardHeader>
          <CardContent>
            {isError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
              >
                Couldn’t load events on page {page + 1}.
                <Button
                  variant="outline"
                  disabled={isFetching}
                  onClick={() => void refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : !data ? (
              <p role="status">Loading audit events…</p>
            ) : filtered.length ? (
              <ol className="divide-y">
                {filtered.map((log) => (
                  <AuditEvent key={log.id} log={log} />
                ))}
              </ol>
            ) : query ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-6 text-sm">
                No matching events on this page.
                <Button variant="outline" onClick={() => setSearch("")}>
                  Clear search
                </Button>
              </div>
            ) : (
              <p className="py-6 text-sm text-muted-foreground">
                {page
                  ? "No events remain on this page."
                  : "No audit events recorded yet."}
              </p>
            )}
            <nav
              aria-label="Audit log pages"
              className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
            >
              <Button
                size="sm"
                variant="outline"
                disabled={page === 0 || isFetching}
                onClick={() => showPage(page - 1)}
              >
                Newer
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page + 1}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={!hasNext || isError || isFetching}
                onClick={() => showPage(page + 1)}
              >
                Older
              </Button>
            </nav>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
