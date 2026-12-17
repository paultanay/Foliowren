import {
  getListFindingsQueryKey, useListFindings, useListScans,
  type Scan, type ScanFinding,
} from "@business-shield/api-client-react";
import { Card } from "./ui/card";
import { categoryLabel } from "./shared/SeverityBadge";

function sameScope(a: Scan, b: Scan) {
  return !!a.scopeHash && !!a.scannerVersion &&
    a.scopeHash === b.scopeHash && a.scannerVersion === b.scannerVersion &&
    [...a.scanTypes].sort().join() === [...b.scanTypes].sort().join();
}

export function ScanComparison({ scan, findings }: { scan: Scan; findings: ScanFinding[] }) {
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

  const key = (f: ScanFinding) => f.category + " · " + f.title;
  const before = new Set(previous.data.map(key));
  const after = new Set(findings.map(key));
  const groups = [
    { title: "New", checks: [...after].filter(f => !before.has(f)) },
    { title: "Still detected", checks: [...after].filter(f => before.has(f)) },
    { title: "No longer detected", checks: [...before].filter(f => !after.has(f)) },
  ];
  const note = "We match findings by category and title for the same page and checks. Content changes can hide findings. Verify fixes manually.";
  const comparison = {
    websiteId: scan.websiteId, categories: scan.scanTypes, note,
    scannerVersion: scan.scannerVersion, scopeHash: scan.scopeHash,
    before: { id: prior.id, completedAt: prior.completedAt, documentHash: prior.documentHash },
    after: { id: scan.id, completedAt: scan.completedAt, documentHash: scan.documentHash }, groups,
  };
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Changes since scan #{prior.id}</h2>
        <a className="text-sm text-primary underline underline-offset-4" download={"comparison-" + prior.id + "-" + scan.id + ".json"}
          href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(comparison, null, 2))}>
          Download comparison
        </a>
      </div>
      <div className="grid gap-4 border-y py-4 sm:grid-cols-3 sm:divide-x">
        {groups.map(group => <section key={group.title} className="min-w-0 [overflow-wrap:anywhere] sm:pl-4 sm:first:pl-0">
          <h3 className="text-sm font-medium">{group.title} · {group.checks.length}</h3>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {group.checks.map(name => <li key={name}>{name.replace(/^\w+/, categoryLabel)}</li>)}
          </ul>
        </section>)}
      </div>
      <p className="text-xs leading-5 text-muted-foreground">{note}</p>
    </Card>
  );
}
