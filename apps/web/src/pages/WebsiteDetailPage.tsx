import { useParams, Link, useLocation } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  useGetWebsite,
  getGetWebsiteQueryKey,
  useListScans,
  useGetMonitoringConfig,
  useTriggerScan,
  getGetMonitoringConfigQueryKey, getListScansQueryKey
} from "@business-shield/api-client-react";
import { ScoreRing } from "@/components/shared/ScoreRing";
import { categoryLabel, StatusBadge } from "@/components/shared/SeverityBadge";
import { Play, ArrowLeft, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toaster";


export function WebsiteDetailPage() {
  const { id } = useParams();
  const websiteId = Number(id);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: website, isLoading: loadingWebsite, isError: siteError } = useGetWebsite(websiteId, {
    query: { enabled: !!websiteId, queryKey: getGetWebsiteQueryKey(websiteId) }
  });

  const { data: scans, isLoading: loadingScans, isError: scanError } = useListScans(websiteId, {
    query: { enabled: !!websiteId, queryKey: getListScansQueryKey(websiteId), refetchInterval: q => q.state.data?.some(s => ["queued", "running"].includes(s.status)) ? 2000 : false }
  });

  const { data: monitoring, isLoading: loadingMonitoring, isError: monitoringError } = useGetMonitoringConfig(websiteId, {
    query: { enabled: !!websiteId, queryKey: getGetMonitoringConfigQueryKey(websiteId) }
  });

  const triggerScanMutation = useTriggerScan({
    mutation: {
      onSuccess: scan => {
        toast({ title: "Scan started", description: "Results will update automatically." });
        queryClient.invalidateQueries({ queryKey: getListScansQueryKey(websiteId) });
        queryClient.invalidateQueries({ queryKey: getGetWebsiteQueryKey(websiteId) });
        navigate(`/websites/${websiteId}/scans/${scan.id}`);
      },
      onError: (err) => {
        toast({ title: "Failed to start scan", description: err.message, variant: "destructive" });
      }
    }
  });

  if (siteError || (!loadingWebsite && !website)) return <AppLayout><div role="alert" className="p-6">Website unavailable. <Link href="/websites" className="underline">Back to websites</Link></div></AppLayout>;
  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <Link href="/websites" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="size-4" /> Websites
        </Link>
        <PageHeader title={loadingWebsite ? "Loading…" : website?.name || "Website details"} description={website?.url}>
          <StatusBadge status={website?.status} />
          <Button
            onClick={() => triggerScanMutation.mutate({ id: websiteId, data: { scanTypes: ["full"] } })}
            disabled={!website || scans?.some(s => ["running", "queued"].includes(s.status)) || triggerScanMutation.isPending || website?.status === "paused"}
          >
            <Play className="size-4" />
            {triggerScanMutation.isPending ? "Starting…" : "Run new scan"}
          </Button>
        </PageHeader>

        <Card className="grid grid-cols-2 gap-y-6 p-5 text-center sm:grid-cols-4 sm:divide-x sm:py-7">
          <ScoreRing score={website?.complianceScore} label="Check score" />
          <ScoreRing risk score={website?.riskScore} label="Risk score" />
          <div className="flex flex-col items-center justify-center">
            <p className="mb-2 text-sm text-muted-foreground">Monitoring</p>
            {monitoringError ? "Settings unavailable" : loadingMonitoring ? <Skeleton className="mx-auto h-6 w-24" /> : (
              <Link href="/monitoring" className="text-sm font-medium text-primary underline underline-offset-4">
                {monitoring?.enabled ? <><span className="capitalize">{monitoring.frequency}</span> scans</> : "Manual scans"}
              </Link>
            )}
          </div>
          <div className="flex flex-col items-center justify-center">
            <p className="mb-2 text-sm text-muted-foreground">Last scan</p>
            {loadingWebsite ? <Skeleton className="mx-auto h-6 w-24" /> : (
              <p className="text-sm font-medium">
                {website?.lastScannedAt ? new Date(website.lastScannedAt).toLocaleDateString() : "Never"}
              </p>
            )}
          </div>
        </Card>

        <section>
          <h2 className="mb-4 font-serif text-3xl">Scan history</h2>
          <Card className="divide-y">
            {scanError ? <p role="alert" className="p-6">Scan history unavailable.</p> : loadingScans ? (
              <Skeleton className="m-5 h-20" />
            ) : scans?.length ? (
              scans.map(scan => (
                <div key={scan.id} className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center">
                  <div className="min-w-0 space-y-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">Scan #{scan.id}</h3>
                      <StatusBadge status={scan.status} />
                      <span className="text-muted-foreground">{new Date(scan.createdAt).toLocaleString()}</span>
                    </div>
                    <p>{scan.scanTypes.map(categoryLabel).join(" · ")}</p>
                    <p className="text-muted-foreground [overflow-wrap:anywhere]">
                      {scan.summary || (scan.status === "completed" && scan.findingsCount != null &&
                        `${scan.findingsCount} finding${scan.findingsCount === 1 ? "" : "s"}`)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-5">
                    {scan.status === "completed" && (
                      <dl className="flex gap-4 text-center">
                        {[["Check", scan.complianceScore], ["Risk", scan.riskScore]].map(([label, score]) => (
                          <div key={label}>
                            <dt className="text-xs text-muted-foreground">{label}</dt>
                            <dd className="font-medium tabular-nums">{typeof score === "number" ? Math.round(score) : "N/A"}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/websites/${websiteId}/scans/${scan.id}`}>
                        View scan <span className="sr-only">#{scan.id}</span><ArrowRight className="size-4" />
                      </Link>
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <p className="px-5 py-12 text-center text-sm text-muted-foreground">
                Run your first scan to see findings and scores here.
              </p>
            )}
          </Card>
        </section>
      </div>
    </AppLayout>
  );
}
