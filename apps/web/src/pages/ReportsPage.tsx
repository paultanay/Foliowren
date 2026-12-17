import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  useListReports, useGenerateReport, useListWebsites, useListScans,
  getListReportsQueryKey, getListAlertsQueryKey, type Report,
} from "@business-shield/api-client-react";
import { Link } from "wouter";
import { downloadDocument } from "@/lib/downloadDocument";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/SeverityBadge";
import { FileText, Download, Eye, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toaster";
import { Badge } from "@/components/ui/badge";

function ScanPickerSelect({
  websiteId,
  value,
  onChange,
}: {
  websiteId: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const { data: scans = [], isLoading, isError, refetch } = useListScans(Number(websiteId));
  const completed = scans.filter((s) => s.status === "completed");

  if (isError) return <Button type="button" variant="outline" onClick={() => refetch()}>Retry loading scans</Button>;
  if (websiteId && !isLoading && !completed.length) {
    return <Link href={`/websites/${websiteId}`} className="block text-sm underline">No completed scans. Open website to run a scan.</Link>;
  }

  return (
    <Select value={value} onValueChange={onChange} disabled={!websiteId || isLoading}>
      <SelectTrigger id="report-scan">
        <SelectValue placeholder={!websiteId ? "Select a website first" : isLoading ? "Loading scans…" : "Select a scan"} />
      </SelectTrigger>
      <SelectContent>
        {completed.map((s) => (
          <SelectItem key={s.id} value={String(s.id)}>
            Scan #{s.id} · {new Date(s.completedAt ?? s.createdAt).toLocaleDateString()} · Check score {s.complianceScore ?? "N/A"}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function Scores({ report }: { report: Report }) {
  if (report.riskScore == null && report.complianceScore == null) return null;
  return (
    <div className="flex gap-2 flex-wrap mb-4">
      {report.riskScore != null && <Badge variant="outline">Risk score {report.riskScore}/100</Badge>}
      {report.complianceScore != null && <Badge variant="outline">Check score {report.complianceScore}/100</Badge>}
    </div>
  );
}

function handleDownload(report: Report, format: "html" | "txt" = "html") {
  const scores = [
    report.riskScore != null && `Risk score ${report.riskScore}/100`,
    report.complianceScore != null && `Check score ${report.complianceScore}/100`,
  ].filter(Boolean).join(" · ");
  downloadDocument({
    filename: `scan-${report.scanId}-report-${report.id}`,
    title: report.title,
    createdAt: report.createdAt,
    sections: [
      { heading: "Scan scores", text: scores || "Unavailable" },
      { heading: "Executive summary", text: report.executiveSummary || "Unavailable" },
      { heading: "Findings and next steps", text: report.recommendations || "Unavailable" },
    ],
  }, format);
}

export function ReportsPage() {
  const { data: reports, isLoading, isError, refetch } = useListReports({
    query: {
      queryKey: getListReportsQueryKey(),
      refetchInterval: ({ state }) => state.data?.some((report) =>
        report.status === "generating" && Date.now() - Date.parse(report.createdAt) < 120000
      ) ? 3000 : false,
    },
  });
  const { data: websites = [], isLoading: loadingSites, isError: sitesError, refetch: reloadSites } = useListWebsites();
  const [open, setOpen] = useState(false);
  const [selectedWebsite, setSelectedWebsite] = useState("");
  const [selectedScan, setSelectedScan] = useState("");
  const [viewReport, setViewReport] = useState<Report | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const generateReport = useGenerateReport({
    mutation: {
      onSuccess: (report) => {
        if (report.status === "ready") setViewReport(report);
        queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListReportsQueryKey() });
        setOpen(false);
        setSelectedWebsite("");
        setSelectedScan("");
      },
      onError: (err) => {
        toast({ title: "Could not generate report", description: err.message, variant: "destructive" });
      },
    },
  });

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseInt(selectedScan, 10);
    if (!id || generateReport.isPending || sitesError) return;
    generateReport.mutate({ id });
  };

  const handleWebsiteChange = (v: string) => {
    setSelectedWebsite(v);
    setSelectedScan("");
  };

  const readyCount = reports?.filter((r) => r.status === "ready").length || 0;
  const pendingCount = reports?.filter((r) => r.status === "generating").length || 0;

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Reports"
          description="Share the findings, scores and next steps from a single page scan."
          actions={reports?.length !== 0 && (
            <Button onClick={() => setOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Generate report
            </Button>
          )}
        />

        {reports && reports.length > 0 && (
          <dl className="grid grid-cols-2 gap-y-4 border-y py-4 sm:grid-cols-4">
            {[
              ["Total reports", reports.length],
              ["Ready", readyCount],
              ["Generating", pendingCount],
              ["Failed", reports.length - readyCount - pendingCount],
            ].map(([label, count]) => (
              <div key={label} className="even:border-l even:pl-4 sm:border-l sm:pl-6 sm:first:border-0 sm:first:pl-0">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-2 font-serif text-3xl tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
        )}

        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setSelectedWebsite(""); setSelectedScan(""); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Generate report</DialogTitle>
              <DialogDescription>
                Select a completed scan to review its scores, open findings and marked fixes.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleGenerate} className="min-w-0 space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="report-website">Website</Label>
                {sitesError ? (
                  <Button type="button" variant="outline" onClick={() => reloadSites()}>Retry loading websites</Button>
                ) : !loadingSites && !websites.length ? (
                  <Link href="/websites" className="block text-sm underline">Add a website to run a scan</Link>
                ) : (
                  <Select value={selectedWebsite} onValueChange={handleWebsiteChange} disabled={loadingSites}>
                    <SelectTrigger id="report-website">
                      <SelectValue placeholder="Choose a website" />
                    </SelectTrigger>
                    <SelectContent className="max-w-[calc(100vw-1rem)] [overflow-wrap:anywhere]">
                      {websites.map((w) => (
                        <SelectItem key={w.id} value={String(w.id)}>
                          {w.name} · {w.url}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="report-scan">Scan</Label>
                <ScanPickerSelect
                  websiteId={selectedWebsite}
                  value={selectedScan}
                  onChange={setSelectedScan}
                />
              </div>

              <DialogFooter className="gap-2 sm:space-x-0">
                <Button type="button" variant="outline" onClick={() => { setOpen(false); handleWebsiteChange(""); }}>Cancel</Button>
                <Button type="submit" disabled={!selectedScan || sitesError || generateReport.isPending} className="gap-2">
                  {generateReport.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Generate report
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <Dialog open={!!viewReport} onOpenChange={(open) => { if (!open) setViewReport(null); }}>
          <DialogContent className="max-w-2xl [overflow-wrap:anywhere]">
            <DialogHeader>
              <DialogTitle className="pr-4 leading-tight">{viewReport?.title}</DialogTitle>
              <DialogDescription>
                Generated {viewReport && new Date(viewReport.createdAt).toLocaleString()}. Open the HTML file in a browser to print or save as PDF.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-5 text-sm leading-relaxed">
              {viewReport && <Scores report={viewReport} />}
              {viewReport?.executiveSummary && (
                <section>
                  <h3 className="mb-2 font-serif text-xl">Executive summary</h3>
                  <p className="whitespace-pre-wrap">{viewReport.executiveSummary}</p>
                </section>
              )}
              {viewReport?.recommendations && (
                <section>
                  <h3 className="mb-2 font-serif text-xl">Findings and next steps</h3>
                  <p className="whitespace-pre-wrap">{viewReport.recommendations}</p>
                </section>
              )}
            </div>
            <DialogFooter className="gap-2 sm:space-x-0">
              <Button variant="outline" onClick={() => viewReport && handleDownload(viewReport, "txt")}>Download text</Button>
              <Button onClick={() => viewReport && handleDownload(viewReport)} className="gap-2">
                <Download className="h-4 w-4" />
                Download HTML
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {isError ? (
            <div role="alert" className="space-y-3">
              <p>Could not load reports.</p>
              <Button variant="outline" onClick={() => refetch()}>Retry</Button>
            </div>
          ) : isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6 space-y-4">
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-10 w-full" />
                </CardContent>
              </Card>
            ))
          ) : reports && reports.length > 0 ? (
            reports.map(report => (
              <Card key={report.id} className="flex flex-col p-5 [overflow-wrap:anywhere]">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <time dateTime={report.createdAt} className="text-sm text-muted-foreground">
                    {new Date(report.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                  </time>
                  <StatusBadge status={report.status} />
                </div>
                <h2 className="mb-3 font-serif text-2xl leading-tight">{report.title}</h2>
                <Scores report={report} />
                {report.status === "failed" && (
                  <p className="text-sm mb-4">Generate a new report from a completed scan.</p>
                )}
                {report.status === "generating" && Date.now() - Date.parse(report.createdAt) >= 120000 && (
                  <p className="text-sm mb-4">This report may have stalled. Try generating it again.</p>
                )}

                {report.executiveSummary && (
                  <p className="mb-4 line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {report.executiveSummary}
                  </p>
                )}

                <div className="mt-auto flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 gap-2"
                    disabled={report.status !== "ready"}
                    onClick={() => report.status === "ready" && setViewReport(report)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Download HTML for ${report.title}`}
                    disabled={report.status !== "ready"}
                    className="size-10 shrink-0"
                    onClick={() => report.status === "ready" && handleDownload(report)}
                  >
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))
          ) : (
            <Card className="col-span-full px-5 py-14 text-center">
              <FileText aria-hidden="true" className="mx-auto mb-5 size-8 text-primary" />
              <h2 className="mb-2 font-serif text-3xl">No reports yet</h2>
              <p className="mx-auto mb-6 max-w-sm text-sm text-muted-foreground">
                Choose a completed scan to create a report for your team or client.
              </p>
              <Button onClick={() => setOpen(true)}>
                <Plus className="size-4" />
                Generate report
              </Button>
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
