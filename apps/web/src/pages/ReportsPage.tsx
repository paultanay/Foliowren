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
import { FileText, Download, Eye, Loader2, Plus, BarChart3, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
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
        <SelectValue placeholder={!websiteId ? "Select a website first" : isLoading ? "Loading scans..." : "Select a scan"} />
      </SelectTrigger>
      <SelectContent>
        {completed.map((s) => (
          <SelectItem key={s.id} value={String(s.id)}>
            Scan #{s.id} - {new Date(s.completedAt ?? s.createdAt).toLocaleDateString()} (Check score {s.complianceScore ?? "--"})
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
      {report.riskScore != null && <Badge variant="outline">Risk: {report.riskScore}/100</Badge>}
      {report.complianceScore != null && <Badge variant="outline">Check score {report.complianceScore}/100</Badge>}
    </div>
  );
}

function handleDownload(report: Report, format: "html" | "txt" = "html") {
  const scores = [
    report.riskScore != null && `Risk ${report.riskScore}/100`,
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
        toast({ title: "Error", description: err.message, variant: "destructive" });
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
      <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8">
        <PageHeader
          title="Executive Reports"
          description="Share the findings, scores and next steps from a single page scan."
          actions={
            <Button onClick={() => setOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Generate Report
            </Button>
          }
        />

        {/* Stats bar */}
        {reports && reports.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: FileText, label: "Total Reports", value: reports.length, color: "text-primary" },
              { icon: CheckCircle2, label: "Ready", value: readyCount, color: "text-green-400" },
              { icon: Clock, label: "Generating", value: pendingCount, color: "text-amber-400" },
              { icon: AlertCircle, label: "Failed", value: reports.length - readyCount - pendingCount, color: "text-destructive" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-border bg-card/50 p-4 flex items-center gap-3">
                <div className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg bg-muted/50">
                  <s.icon className={`h-4 w-4 ${s.color}`} />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="text-lg font-bold">{s.value}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Generate dialog */}
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setSelectedWebsite(""); setSelectedScan(""); } }}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Generate Executive Report
              </DialogTitle>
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
                      <SelectValue placeholder="Choose a website..." />
                    </SelectTrigger>
                    <SelectContent className="max-w-[calc(100vw-1rem)] [overflow-wrap:anywhere]">
                      {websites.map((w) => (
                          <SelectItem key={w.id} value={String(w.id)}>
                            {w.name} - {w.url}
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
                {!selectedWebsite && (
                  <p className="text-xs text-muted-foreground">Select a website to see available scans</p>
                )}
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setOpen(false); handleWebsiteChange(""); }}>Cancel</Button>
                <Button type="submit" disabled={!selectedScan || sitesError || generateReport.isPending} className="gap-2">
                  {generateReport.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Generate Report
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* View Report Dialog */}
        <Dialog open={!!viewReport} onOpenChange={(open) => { if (!open) setViewReport(null); }}>
          <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto [overflow-wrap:anywhere]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                {viewReport?.title}
              </DialogTitle>
              <DialogDescription>
                Generated {viewReport && new Date(viewReport.createdAt).toLocaleString()}. Open the HTML file in a browser to print or save as PDF.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
              {viewReport && <Scores report={viewReport} />}
              {viewReport?.executiveSummary && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Executive Summary</p>
                  <p className="whitespace-pre-wrap [overflow-wrap:anywhere] text-sm text-muted-foreground leading-relaxed">{viewReport.executiveSummary}</p>
                </div>
              )}
              {viewReport?.recommendations && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Findings and next steps</p>
                  <div className="rounded-xl bg-muted/30 border border-border p-4">
                    <pre className="text-sm whitespace-pre-wrap [overflow-wrap:anywhere] text-muted-foreground leading-relaxed font-sans">
                      {viewReport.recommendations}
                    </pre>
                  </div>
                </div>
              )}
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => viewReport && handleDownload(viewReport, "txt")}>Download text</Button>
              <Button onClick={() => viewReport && handleDownload(viewReport)} className="gap-2">
                <Download className="h-4 w-4" />
                Download HTML
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reports grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
            reports.map((report, i) => (
              <motion.div
                key={report.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
              >
                <Card className="hover:border-primary/40 transition-colors flex flex-col h-full">
                  <CardContent className="p-6 flex flex-col h-full [overflow-wrap:anywhere]">
                    <div className="flex justify-between items-start mb-4">
                      <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                        <FileText className="h-5 w-5 text-blue-400" />
                      </div>
                      <StatusBadge status={report.status} />
                    </div>

                    <h3 className="font-semibold mb-1 line-clamp-2">{report.title}</h3>
                    <p className="text-xs text-muted-foreground mb-3">
                      {new Date(report.createdAt).toLocaleDateString("en-US", {
                        month: "long", day: "numeric", year: "numeric",
                      })}
                    </p>

                    <Scores report={report} />
                    {report.status === "failed" && (
                      <p className="text-sm mb-4">Generate a new report from a completed scan.</p>
                    )}
                    {report.status === "generating" && Date.now() - Date.parse(report.createdAt) >= 120000 && (
                      <p className="text-sm mb-4">This report may have stalled. Try generating it again.</p>
                    )}

                    {report.executiveSummary && (
                      <p className="whitespace-pre-wrap [overflow-wrap:anywhere] text-xs text-muted-foreground line-clamp-3 mb-4 flex-1">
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
                        className="flex-shrink-0"
                        onClick={() => report.status === "ready" && handleDownload(report)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          ) : (
            <div className="col-span-full text-center py-20 border border-dashed border-border rounded-2xl bg-card/30">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/30 mx-auto mb-4">
                <FileText className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No reports yet</h3>
              <p className="text-muted-foreground text-sm mb-6 max-w-sm mx-auto">
                Choose a completed scan to create a report for your team or client.
              </p>
              <Button onClick={() => setOpen(true)} className="gap-2">
                <Plus className="h-4 w-4" />
                Generate First Report
              </Button>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
