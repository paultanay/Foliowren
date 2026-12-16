import {
  Activity,
  ArrowRight,
  Bell,
  CircleAlert,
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
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

function LoadError({ section, retry }: { section: string; retry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      Couldn’t load {section}.
      <Button variant="outline" size="sm" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}

function PortfolioSummary() {
  const { data, isError, refetch } = useGetDashboardSummary();
  if (isError)
    return <LoadError section="the portfolio summary" retry={refetch} />;
  if (!data) return <Skeleton className="h-32" />;
  const metrics = [
    {
      label: "Average scan score",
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
      label: "Open critical issues",
      value: data.lastScanAt ? data.criticalIssues : null,
      icon: CircleAlert,
    },
    { label: "Unread alerts", value: data.unreadAlerts, icon: Bell },
  ];
  return (
    <section aria-label="Portfolio summary" className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(({ label, value, suffix, icon: Icon }) => (
          <div key={label} className="rounded-xl border bg-card p-3 sm:p-5">
            <dt className="flex min-h-10 items-center justify-between gap-2 text-sm text-muted-foreground">
              {label}{" "}
              <Icon
                className="hidden shrink-0 sm:block"
                size={17}
                aria-hidden="true"
              />
            </dt>
            <dd className="mt-2 flex flex-wrap items-baseline gap-1.5 text-3xl font-semibold tabular-nums">
              {value ?? <span className="text-lg">No scan</span>}
              {suffix && (
                <span className="text-sm text-muted-foreground">{suffix}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm leading-6 text-muted-foreground">
        {data.lastScanAt ? (
          <>
            Last full scan {new Date(data.lastScanAt).toLocaleString()}. Scores
            reflect findings at scan time. Marking a finding fixed updates the
            open count only.
          </>
        ) : data.totalWebsites ? (
          <>
            Choose a website and run a full scan to see its score and open
            issues.
          </>
        ) : (
          <>Add a website and finish a full scan to see your first result.</>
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
    <ol className="grid grid-cols-7 gap-1 text-center text-sm tabular-nums">
      {data.map(({ date, complianceScore }) => (
        <li key={date} className="flex flex-col items-center gap-2">
          <time
            dateTime={date}
            className="order-last text-xs text-muted-foreground"
          >
            <span className="sr-only">{date}</span>
            <span aria-hidden="true">{dayLabel.format(new Date(date))}</span>
          </time>
          <span>
            {complianceScore ?? (
              <>
                <span aria-hidden="true">—</span>
                <span className="sr-only">No score</span>
              </>
            )}
          </span>
          <div
            aria-hidden="true"
            className="flex h-32 w-2/3 max-w-10 items-end overflow-hidden rounded-md bg-muted"
          >
            {complianceScore != null && (
              <div
                className="w-full rounded-md bg-teal-400"
                style={{ height: `${complianceScore}%` }}
              />
            )}
          </div>
        </li>
      ))}
    </ol>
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
  return (
    <dl className="divide-y">
      {data.map((item) => (
        <div
          key={item.category}
          className="flex items-center justify-between gap-3 py-3 text-sm"
        >
          <dt>{item.category}</dt>
          <dd className="font-semibold tabular-nums">{item.issueCount}</dd>
        </div>
      ))}
    </dl>
  );
}

function RecentActivity() {
  const { data, isError, refetch } = useGetDashboardActivity({ limit: 5 });
  if (isError) return <LoadError section="recent activity" retry={refetch} />;
  if (!data) return <Skeleton className="h-32" />;
  if (!data.length)
    return <p className="text-sm text-muted-foreground">No recent activity.</p>;
  return (
    <ol className="divide-y">
      {data.map((item) => (
        <li key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
          <Activity
            aria-hidden="true"
            className="mt-1 shrink-0 text-muted-foreground"
            size={16}
          />
          <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
            <h3 className="font-medium">{item.title}</h3>
            <p className="mt-1 text-muted-foreground">{item.description}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {item.websiteId && item.websiteName && (
                <Link
                  className="mr-3 underline underline-offset-2"
                  href={`/websites/${item.websiteId}`}
                >
                  {item.websiteName}
                </Link>
              )}
              <time dateTime={item.createdAt}>
                {new Date(item.createdAt).toLocaleString()}
              </time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function DashboardPage() {
  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
        <PageHeader
          title="Dashboard"
          description="Scores and open issues use each website’s latest completed full scan."
          actions={
            <Button asChild>
              <Link href="/websites">
                Manage websites <ArrowRight />
              </Link>
            </Button>
          }
        />
        <PortfolioSummary />
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>
                <h2>Daily scan scores</h2>
              </CardTitle>
              <CardDescription>
                Each UTC day averages one result per website, using its final
                full scan that day. A dash means no score.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              <DailyScores />
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>
                <h2>Open findings</h2>
              </CardTitle>
              <CardDescription>
                Only categories with open issues appear. Reading an alert leaves
                its findings open.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OpenFindings />
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Recent activity</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RecentActivity />
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
