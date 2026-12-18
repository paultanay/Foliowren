import { useState } from "react";
import { useParams, Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScoreRing } from "@/components/shared/ScoreRing";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScanComparison } from "@/components/ScanComparison";
import { markFindingFixed, type ScanFinding, useGetScan, useListFindings, getGetScanQueryKey, getListFindingsQueryKey, getGetRiskBreakdownQueryKey, getGetDashboardSummaryQueryKey } from "@business-shield/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { categoryLabel, SeverityBadge, StatusBadge } from "@/components/shared/SeverityBadge";
import {
  ArrowLeft, ShieldCheck,
  Loader2, CheckCircle2, ChevronDown,
} from "lucide-react";
import { useToast } from "@/components/ui/toaster";

export function ScanDetailPage() {
  const { id, scanId } = useParams();
  const parsedScanId = Number(scanId);
  const websiteId = Number(id);
  const queryClient = useQueryClient();
  const valid = [websiteId, parsedScanId].every(n => Number.isInteger(n) && n > 0 && n <= 2147483647);
  const { data: scan, isLoading: loadingScan, isError, refetch } = useGetScan(parsedScanId, {
    query: { enabled: valid, queryKey: getGetScanQueryKey(parsedScanId),
      refetchInterval: q => ["queued", "running"].includes(q.state.data?.status ?? "") ? 2000 : false },
  });
  const { data: findings, isLoading: loadingFindings, isError: findingsError, refetch: retryFindings } = useListFindings(parsedScanId, {
    query: { enabled: scan?.status === "completed" && scan.websiteId === websiteId, queryKey: getListFindingsQueryKey(parsedScanId) },
  });

  function invalidateFindings() {
    queryClient.invalidateQueries({ queryKey: getListFindingsQueryKey(parsedScanId) });
    queryClient.invalidateQueries({ queryKey: getGetRiskBreakdownQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  }

  if (!scan || isError || scan.websiteId !== websiteId || scan.status !== "completed") {
    const failed = scan?.status === "failed";
    const unavailable = isError || !valid || (!loadingScan && scan?.websiteId !== websiteId);
    return (
      <AppLayout>
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-8">
          <Link href="/websites" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="size-4" /> Websites
          </Link>
          <Card className="mt-6 space-y-4 px-6 py-12 text-center">
            {!unavailable && !failed && <Loader2 className="mx-auto size-7 text-primary motion-safe:animate-spin" />}
            <div role="status">
              <h1 className="font-serif text-3xl">
                {unavailable ? "Scan unavailable" : loadingScan ? "Loading scan…" : failed ? "Scan failed" : "Scan in progress"}
              </h1>
            </div>
            {!unavailable && !loadingScan && (
              <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {failed ? scan?.summary ?? "No results were recorded." : "Results will appear here when the scan finishes."}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              {isError && <Button onClick={() => void refetch()}>Try again</Button>}
              {valid && <Button asChild variant="outline"><Link href={`/websites/${websiteId}`}>View website</Link></Button>}
            </div>
          </Card>
        </div>
      </AppLayout>
    );
  }

  const incomplete = findingsError || (findings && scan.findingsCount != null && findings.length !== scan.findingsCount);
  const loadedFindings = incomplete ? undefined : findings;
  const total = scan.findingsCount ?? loadedFindings?.length;
  const categories = [...new Set(findings?.map(f => f.category))];
  const filters = [
    { name: "all", items: findings ?? [] },
    ...categories.map(name => ({ name, items: findings?.filter(f => f.category === name) ?? [] })),
  ];

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Link href={`/websites/${websiteId}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="size-4" /> Back to website
        </Link>
        <PageHeader title={`Scan #${scan.id}`} actions={<StatusBadge status={scan.status} />}
          description={scan.completedAt ? `Completed ${new Date(scan.completedAt).toLocaleString()}` : "Scan results"} />
        <Card className="grid gap-6 p-5 sm:grid-cols-[14rem_1fr] sm:p-6">
          <div className="grid grid-cols-2 items-center">
            <ScoreRing label="Check score" score={scan.complianceScore} />
            <ScoreRing label="Risk score" score={scan.riskScore} risk />
          </div>
          <div className="min-w-0 space-y-3 border-t pt-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
            <h2 className="font-serif text-2xl">
              {total == null ? "Findings" : `${total} ${total === 1 ? "finding" : "findings"}`}
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Critical", count: scan.criticalCount },
                { label: "High", count: scan.highCount },
                { label: "Medium", count: scan.mediumCount },
                { label: "Low", count: scan.lowCount },
              ].map(({ label, count }) => {
                const value = count ?? loadedFindings?.filter(f => f.severity === label.toLowerCase()).length;
                return value == null ? null : (
                  <SeverityBadge key={label} severity={value ? label : "info"}>{value} {label}</SeverityBadge>
                );
              })}
            </div>
            {scan.summary && <p className="text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{scan.summary}</p>}
            {scan.scannerVersion && (
              <details className="text-sm text-muted-foreground">
                <summary className="cursor-pointer text-primary">
                  {scan.isFull == null ? "Scan" : scan.isFull ? "Full scan" : "Partial scan"} · {scan.scanTypes.map(categoryLabel).join(", ")} · Rules v{scan.scannerVersion}
                </summary>
                <dl className="mt-3 space-y-1 break-all">
                  <dt>Page and check configuration (SHA-256)</dt><dd className="font-mono text-xs">{scan.scopeHash || "Unavailable"}</dd>
                  <dt>HTML and checked headers (SHA-256)</dt><dd className="font-mono text-xs">{scan.documentHash || "Unavailable"}</dd>
                </dl>
              </details>
            )}
          </div>
        </Card>
        {loadedFindings && <ScanComparison scan={scan} findings={loadedFindings} />}

        <section>
          <h2 className="mb-4 font-serif text-3xl">Findings by category</h2>
          {incomplete ? (
            <div role="alert">Could not load all findings. <Button onClick={() => void retryFindings()}>Try again</Button></div>
          ) : loadingFindings ? (
            <Skeleton className="h-24 w-full" />
          ) : findings?.length ? (
            <Tabs defaultValue="all">
              <TabsList aria-label="Finding categories" className="mb-4 flex h-auto flex-wrap justify-start gap-1 p-1">
                {filters.map(({ name, items }) => (
                  <TabsTrigger key={name} value={name}>
                    {categoryLabel(name)} ({items.length})
                  </TabsTrigger>
                ))}
              </TabsList>
              {filters.map(({ name, items }) => (
                <TabsContent key={name} value={name}>
                  <Card className="divide-y">
                    {items.map(f => <FindingCard key={f.id} finding={f} onFixed={invalidateFindings} />)}
                  </Card>
                </TabsContent>
              ))}
            </Tabs>
          ) : (
            <Card className="px-5 py-12 text-center">
              <ShieldCheck className="mx-auto mb-4 size-8 text-primary" />
              <p className="mb-2 font-serif text-2xl">No findings from these checks</p>
              <p className="text-sm text-muted-foreground">This result covers the selected checks on one page. Manual review is still needed.</p>
            </Card>
          )}
        </section>
      </div>
    </AppLayout>
  );
}

function FindingCard({ finding, onFixed }: { finding: ScanFinding; onFixed: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [fixing, setFixing] = useState(false);
  const { toast } = useToast();
  const { evidence } = finding;

  async function handleMarkFixed() {
    setFixing(true);
    try {
      await markFindingFixed(finding.id);
      toast({ title: "Marked as fixed", description: "Run another scan to verify the change." });
      onFixed();
    } catch (err) {
      toast({ title: "Could not mark finding as fixed", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setFixing(false);
    }
  }

  return (
    <article className="space-y-4 p-4 text-sm [overflow-wrap:anywhere] sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <SeverityBadge severity={finding.severity} />
        <span className="text-muted-foreground">{categoryLabel(finding.category)}</span>
        {evidence && (
          <span className="font-medium">
            {evidence.total} affected {evidence.total === 1 ? "element" : "elements"}
          </span>
        )}
        {finding.wcagCriteria && <span className="text-muted-foreground">{finding.wcagCriteria}</span>}
        <div className="ml-auto">
          {finding.isFixed ? (
            <span className="inline-flex items-center gap-1 font-medium text-primary">
              <CheckCircle2 className="size-4" /> Fixed
            </span>
          ) : (
            <Button size="sm" variant="outline" disabled={fixing} onClick={handleMarkFixed}>
              {fixing ? <Loader2 className="size-4 animate-spin" /> : null} Mark fixed
            </Button>
          )}
        </div>
      </div>
      <h3>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          className="flex w-full items-center justify-between gap-3 text-left text-base font-semibold hover:text-primary">
          {finding.title}
          <ChevronDown className={`size-4 shrink-0 text-muted-foreground ${expanded ? "rotate-180" : ""}`} />
        </button>
      </h3>
      <p className={`leading-relaxed text-muted-foreground ${expanded ? "" : "line-clamp-1"}`}>{finding.description}</p>
      {expanded && (
        <>
          {finding.recommendation && (
            <div className="rounded-lg bg-primary/5 p-4 leading-relaxed">
              <h4 className="mb-1 font-semibold text-primary">Recommendation</h4>
              {finding.recommendation}
            </div>
          )}
          {evidence ? (
            <div className="space-y-2">
              {evidence.samples.length < evidence.total && (
                <p className="text-muted-foreground">Showing {evidence.samples.length} of {evidence.total}</p>
              )}
              <ol aria-label="Affected elements" className="list-decimal space-y-1 rounded-lg bg-muted py-3 pr-3 pl-10 text-xs marker:text-muted-foreground">
                {evidence.samples.map(({ element }, index) => (
                  <li key={index}><code>{element}</code></li>
                ))}
              </ol>
            </div>
          ) : finding.element && (
            <div>
              <h4 className="mb-1 font-medium">Affected element</h4>
              <code className="text-xs">{finding.element}</code>
            </div>
          )}
          {finding.codeSnippet && !evidence?.samples.some(sample => sample.element === finding.codeSnippet) && (
            <div>
              <h4 className="mb-1 font-medium">Code</h4>
              <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs"><code>{finding.codeSnippet}</code></pre>
            </div>
          )}
        </>
      )}
    </article>
  );
}
