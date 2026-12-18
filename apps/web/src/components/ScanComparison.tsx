import {
  getListFindingsQueryKey, useGetWebsite, useListFindings, useListScans,
  type Scan, type ScanFinding,
} from "@business-shield/api-client-react";
import { compareFindings, type Comparison, type ElementChange } from "@/lib/compareFindings";
import { downloadComparison } from "@/lib/downloadComparison";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { categoryLabel } from "./shared/SeverityBadge";

function sameScope(a: Scan, b: Scan) {
  return !!a.scopeHash && !!a.scannerVersion &&
    a.scopeHash === b.scopeHash && a.scannerVersion === b.scannerVersion &&
    [...a.scanTypes].sort().join() === [...b.scanTypes].sort().join();
}

export function ScanComparison({ scan, findings }: { scan: Scan; findings: ScanFinding[] }) {
  const website = useGetWebsite(scan.websiteId);
  const history = useListScans(scan.websiteId);
  const prior = history.data?.filter(s => s.websiteId === scan.websiteId && s.id < scan.id &&
    s.status === "completed" && sameScope(scan, s)).sort((a,b) => b.id - a.id)[0];
  const previous = useListFindings(prior?.id ?? 0, {
    query: { enabled: !!prior, queryKey: getListFindingsQueryKey(prior?.id ?? 0) },
  });
  if (history.isError || (prior && previous.isError)) {
    return <p role="alert">Comparison unavailable. Previous results could not be loaded.</p>;
  }
  if (history.isLoading || (prior && !previous.data)) return <p role="status">Loading comparison…</p>;
  if (!scan.scopeHash || !scan.scannerVersion) {
    return <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">This older result has no record of the rules applied. Run a new scan to set a comparison baseline.</p>;
  }
  if (!prior || !previous.data) return <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">No earlier scan matched this page, coverage and scanner version. Run these checks again after your next release.</p>;
  if (previous.data.length !== prior.findingsCount || findings.length !== scan.findingsCount) {
    return <p role="alert">Comparison unavailable. One of the scans has incomplete evidence.</p>;
  }

  const { groups, elementChanges } = compareFindings(previous.data, findings);
  const note = elementChanges.length
    ? "We match rules by category and title, and elements by unique identifiers. Page changes can hide findings. Verify fixes manually."
    : "We match findings by category and title for the same page and checks. Content changes can hide findings. Verify fixes manually.";
  const comparison: Comparison = {
    websiteId: scan.websiteId, categories: scan.scanTypes, note,
    scannerVersion: scan.scannerVersion, scopeHash: scan.scopeHash,
    before: { id: prior.id, completedAt: prior.completedAt, documentHash: prior.documentHash },
    after: { id: scan.id, completedAt: scan.completedAt, documentHash: scan.documentHash }, groups,
    ...(elementChanges.length ? { elementChanges } : {}),
  };
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Changes since scan #{prior.id}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={() => downloadComparison(comparison, website.data?.name)}>
            Save HTML report
          </Button>
          <a className="text-sm text-primary underline underline-offset-4" download={"comparison-" + prior.id + "-" + scan.id + ".json"}
            href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(comparison, null, 2))}>
            Download comparison
          </a>
        </div>
      </div>
      <h3 className={elementChanges.length ? "font-semibold" : "sr-only"}>Rule changes</h3>
      <div className="grid gap-4 border-y py-4 sm:grid-cols-3 sm:divide-x">
        {groups.map(group => <section key={group.title} className="min-w-0 [overflow-wrap:anywhere] sm:pl-4 sm:first:pl-0">
          <h4 className="text-sm font-medium">{group.title} · {group.checks.length}</h4>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {group.checks.map(name => <li key={name}>{name.replace(/^\w+/, categoryLabel)}</li>)}
          </ul>
        </section>)}
      </div>
      {elementChanges.length > 0 && (
        <section aria-label="Element changes" className="space-y-3">
          <h3 className="font-semibold">Element changes</h3>
          {elementChanges.map(change => <RuleElements key={change.check} change={change} />)}
        </section>
      )}
      <p className="text-xs leading-5 text-muted-foreground">{note}</p>
    </Card>
  );
}

function RuleElements({ change }: { change: ElementChange }) {
  return (
    <article className="space-y-3 rounded-lg bg-muted/60 p-3 text-sm [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="font-medium">{change.check.replace(/^\w+/, categoryLabel)}</h4>
        <span className="text-muted-foreground tabular-nums">
          Before {change.before ?? "unknown"} · Now {change.after ?? "unknown"}
        </span>
      </div>
      <div className="grid gap-3 empty:hidden sm:grid-cols-2 lg:grid-cols-3">
        <Elements label="New" samples={change.new} />
        <Elements label="Still detected" samples={change.stillDetected} />
        <Elements label="No longer detected" samples={change.noLongerDetected} />
      </div>
      {change.needsReview && (
        <div className="space-y-2 border-t pt-3">
          <p><strong>Needs review.</strong> {change.review.reason}</p>
          <div className="grid gap-3 empty:hidden sm:grid-cols-2">
            <Elements label="Review before" samples={change.review.before} />
            <Elements label="Review now" samples={change.review.after} />
          </div>
        </div>
      )}
    </article>
  );
}

function Elements({ label, samples }: { label: string; samples: ElementChange["new"] }) {
  if (!samples.length) return null;
  const items = samples.map(({ element }, index) => <li key={index}><code>{element}</code></li>);
  return (
    <div className="min-w-0 space-y-1">
      <p className="font-medium">{label} · {samples.length}</p>
      <ul aria-label={label} className="space-y-1 text-xs">{items.slice(0, 3)}</ul>
      {items.length > 3 && (
        <details>
          <summary className="cursor-pointer text-primary">{items.length - 3} more</summary>
          <ul className="mt-1 space-y-1 text-xs">{items.slice(3)}</ul>
        </details>
      )}
    </div>
  );
}
