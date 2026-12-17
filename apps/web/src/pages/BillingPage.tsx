import { Link } from "wouter";
import { ArrowRight, Bell, FileText, Globe, RefreshCw, ScanLine } from "lucide-react";
import { useGetDashboardSummary, useListReports } from "@business-shield/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function BillingPage() {
  const summary = useGetDashboardSummary();
  const reports = useListReports();
  const refreshing = summary.isFetching || reports.isFetching;
  const metrics = [
    {
      label: "Websites",
      value: summary.data?.totalWebsites,
      icon: Globe,
      href: "/websites",
      action: "Manage websites",
    },
    {
      label: "Recorded scans",
      value: summary.data?.totalScans,
      icon: ScanLine,
      href: "/dashboard",
      action: "View dashboard",
    },
    {
      label: "Saved reports",
      value: reports.data?.length,
      icon: FileText,
      href: "/reports",
      action: "Open reports",
    },
    {
      label: "Unread alerts",
      value: summary.data?.unreadAlerts,
      icon: Bell,
      href: "/alerts",
      action: "Review alerts",
    },
  ];

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Workspace usage"
          description="Scan totals include all recorded attempts for websites in this workspace."
          actions={
            <Button
              variant="outline"
              disabled={refreshing}
              onClick={() => {
                void summary.refetch();
                void reports.refetch();
              }}
            >
              <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
              {refreshing ? "Refreshing…" : "Refresh"}
            </Button>
          }
        />
        {(summary.isError || reports.isError) && (
          <p role="alert" className="text-sm text-destructive">
            Some counts could not be refreshed. Previously loaded counts may be out of date.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy={refreshing}>
          {metrics.map(({ label, value, icon: Icon, href, action }) => (
            <Card key={label}>
              <CardContent className="space-y-4 pt-6">
                <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Icon className="h-4 w-4" /> {label}
                </h2>
                <p className="text-4xl font-medium tracking-tight text-primary tabular-nums">
                  {value?.toLocaleString() ?? (
                    <span className="text-base">{refreshing ? "Loading…" : "Unavailable"}</span>
                  )}
                </p>
                <Link
                  className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
                  href={href}
                >
                  {action} <ArrowRight className="h-4 w-4" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppLayout>
  );
}
