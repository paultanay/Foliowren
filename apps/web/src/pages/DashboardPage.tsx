import {
  Activity,
  ArrowRight,
  Bell,
  CircleAlert,
  FileSignature,
  FileText,
  Globe,
  ScanLine,
} from "lucide-react";
import { Link } from "wouter";
import {
  useGetDashboardSummary,
  useGetDashboardActivity,
  useGetRiskBreakdown,
  useGetComplianceTrend,
} from "@business-shield/api-client-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

const timestamp = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function LoadError({ section, retry }: { section: string; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      Couldn’t load {section}.
      <Button variant="outline" size="sm" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}

function PortfolioSummary() {
  const { data, isError, refetch } = useGetDashboardSummary();
  if (isError) return <LoadError section="the portfolio summary" retry={refetch} />;
  if (!data) return <Skeleton className="h-36" />;
  const metrics = [
    {
      label: "Average score",
      value: data.avgComplianceScore,
      suffix: data.avgComplianceScore != null ? "/ 100" : "",
      icon: ScanLine,
    },
    {
      label: "Active websites",
      value: data.activeWebsites,
      suffix: `/ ${data.totalWebsites}`,
      icon: Globe,
    },
    {
      label: "Critical issues",
      value: data.lastScanAt ? data.criticalIssues : null,
      urgent: data.lastScanAt && data.criticalIssues > 0,
      icon: CircleAlert,
    },
    { label: "Unread alerts", value: data.unreadAlerts, icon: Bell },
  ];
  return (
    <section aria-label="Portfolio summary" className="space-y-3">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-4">
        {metrics.map(({ label, value, suffix, icon: Icon, urgent }) => (
          <div key={label} className="flex flex-col justify-between gap-4 bg-card p-4 xl:p-6">
            <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Icon className="hidden shrink-0 sm:block" size={17} aria-hidden="true" />
              {label}
            </dt>
            <dd
              className={`flex min-h-9 flex-wrap items-baseline gap-1.5 text-3xl font-medium tabular-nums tracking-tight sm:text-4xl ${urgent ? "text-destructive" : "text-primary"}`}
            >
              {value ?? <span className="self-center text-lg">No scan</span>}
              {suffix && (
                <span className="text-sm font-normal text-muted-foreground">{suffix}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {data.lastScanAt ? (
          <>
            Last full scan{" "}
            <time dateTime={data.lastScanAt}>{timestamp.format(new Date(data.lastScanAt))}</time>.
            Fixes update open counts immediately. Scores change after a new scan.
          </>
        ) : data.totalWebsites ? (
          <>Choose a website and run a full scan to see its score and open issues.</>
        ) : (
          <>Add a website and run a full scan to see your first result.</>
        )}
      </p>
    </section>
  );
}

const dayLabel = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function DailyScores() {
  const { data, isError, refetch } = useGetComplianceTrend();
  if (isError) return <LoadError section="daily scores" retry={refetch} />;
  if (!data) return <Skeleton className="h-48" />;
  if (!data.some((point) => point.complianceScore != null)) {
    return (
      <p className="py-6 text-sm text-muted-foreground">
        No full scan scores in the last seven days.
      </p>
    );
  }
  return (
    <div className="relative ml-7 mt-6 mb-12 h-36 text-xs tabular-nums">
      {[0, 50, 100].map((value) => (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-dashed"
          key={value}
          style={{ bottom: value + "%" }}
        >
          <span className="absolute right-full -translate-y-1/2 pr-2 text-muted-foreground">
            {value}
          </span>
        </div>
      ))}
      <ol className="absolute inset-0 grid grid-cols-7">
        {data.map(({ date, complianceScore }) => (
          <li key={date} className="relative flex flex-col items-center justify-end">
            {complianceScore != null ? (
              <>
                <span className="mb-1 font-semibold">{complianceScore}</span>
                <div
                  aria-hidden="true"
                  className="w-3/5 max-w-10 shrink-0 rounded-t bg-primary"
                  style={{ height: `${complianceScore}%` }}
                />
              </>
            ) : (
              <span className="mb-1 text-muted-foreground">
                <span aria-hidden="true">N/A</span>
                <span className="sr-only">No score</span>
              </span>
            )}
            <time
              dateTime={date}
              className="absolute top-full mt-2 w-full text-center text-muted-foreground"
            >
              <span className="sr-only">{date}</span>
              <span aria-hidden="true" className="max-sm:flex max-sm:flex-col">
                {dayLabel.formatToParts(new Date(date)).map(({ type, value }) => (
                  <span key={type}>{value}</span>
                ))}
              </span>
            </time>
          </li>
        ))}
      </ol>
    </div>
  );
}

function OpenFindings() {
  const { data, isError, refetch } = useGetRiskBreakdown();
  const { data: summary } = useGetDashboardSummary();
  if (isError) return <LoadError section="open findings" retry={refetch} />;
  if (!data) return <Skeleton className="h-24" />;
  if (!data.length)
    return (
      <p className="py-6 text-sm text-muted-foreground">
        {summary?.lastScanAt
          ? "No open findings in the latest full scans."
          : "Findings appear here after a full scan."}
      </p>
    );
  const total = data.reduce((count, item) => count + item.issueCount, 0);
  return (
    <dl className="space-y-4">
      {data.map((item) => (
        <div key={item.category} className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <dt className="flex-1 [overflow-wrap:anywhere]">{item.category}</dt>
          <dd className="font-semibold tabular-nums">{item.issueCount}</dd>
          <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary/70"
              style={{ width: `${(100 * item.issueCount) / total}%` }}
            />
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between border-t pt-4 font-semibold">
        <dt>Total open</dt>
        <dd className="tabular-nums">{total}</dd>
      </div>
    </dl>
  );
}

const activityIcons = {
  scan_complete: ScanLine,
  website_added: Globe,
  report_generated: FileText,
  policy_generated: FileSignature,
  alert_created: Bell,
};

function RecentActivity() {
  const { data, isError, refetch } = useGetDashboardActivity({ limit: 5 });
  if (isError) return <LoadError section="recent activity" retry={refetch} />;
  if (!data) return <Skeleton className="h-32" />;
  if (!data.length) return <p className="text-sm text-muted-foreground">No recent activity.</p>;
  return (
    <ol className="divide-y">
      {data.map((item) => {
        const Icon = activityIcons[item.type] ?? Activity;
        return (
          <li key={item.id} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
            <Icon aria-hidden="true" className="mt-0.5 shrink-0 text-primary" size={17} />
            <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm sm:flex-row sm:justify-between">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 text-muted-foreground">{item.description}</p>
                {item.websiteId && item.websiteName && (
                  <Link
                    className="mt-2 inline-block text-primary underline underline-offset-2"
                    href={`/websites/${item.websiteId}`}
                  >
                    {item.websiteName}
                  </Link>
                )}
              </div>
              <time
                dateTime={item.createdAt}
                className="shrink-0 text-xs leading-5 text-muted-foreground"
              >
                {timestamp.format(new Date(item.createdAt))}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function DashboardPage() {
  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Dashboard"
          description="Scores and open issues from each website’s latest full scan."
          actions={
            <Button asChild>
              <Link href="/websites">
                Manage websites <ArrowRight />
              </Link>
            </Button>
          }
        />
        <PortfolioSummary />
        <div className="grid gap-6 md:grid-cols-5">
          <Card className="md:col-span-3">
            <CardHeader>
              <CardTitle className="font-serif text-2xl font-medium">
                <h2>Daily scan scores</h2>
              </CardTitle>
              <CardDescription>
                Average of each site’s last full scan per day (UTC).
              </CardDescription>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              <DailyScores />
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle className="font-serif text-2xl font-medium">
                <h2>Open findings</h2>
              </CardTitle>
              <CardDescription>Unresolved issues by category.</CardDescription>
            </CardHeader>
            <CardContent>
              <OpenFindings />
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle className="font-serif text-2xl font-medium">
              <h2>Recent activity</h2>
            </CardTitle>
            <Link
              href="/alerts"
              className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              View alerts <ArrowRight size={15} />
            </Link>
          </CardHeader>
          <CardContent>
            <RecentActivity />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
