import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import {
  useListAlerts,
  useMarkAllAlertsRead,
  markAlertRead,
  getListAlertsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@business-shield/api-client-react";
import { Card } from "@/components/ui/card";
import { SeverityBadge } from "@/components/shared/SeverityBadge";
import { Bell, Check, Shield, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toaster";
import { useState } from "react";

export function AlertsPage() {
  const { data: alerts, isLoading, isError, refetch } = useListAlerts();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [markingId, setMarkingId] = useState<number | null>(null);

  function refresh() {
    queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  }

  async function handleMarkRead(alertId: number) {
    setMarkingId(alertId);
    try {
      await markAlertRead(alertId);
      refresh();
    } catch {
      toast({ title: "Could not mark this alert as read", variant: "destructive" });
    } finally {
      setMarkingId(null);
    }
  }

  const markAllRead = useMarkAllAlertsRead({
    mutation: {
      onError: () => toast({ title: "Could not mark alerts as read", variant: "destructive" }),
      onSuccess: () => {
        toast({ title: "All alerts marked as read" });
        refresh();
      },
    },
  });

  const getIcon = (type: string) => {
    if (type.includes("security") || type.includes("drift")) return <Shield className="h-4 w-4" />;
    if (type.includes("expiry") || type.includes("downtime")) return <Clock className="h-4 w-4" />;
    return <Bell className="h-4 w-4" />;
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Alerts"
          description="Reading an alert leaves its findings open until you mark them fixed."
        >
          <Button
            variant="outline"
            onClick={() => markAllRead.mutate()}
            disabled={
              markAllRead.isPending || markingId !== null || !alerts?.some((a) => !a.isRead)
            }
          >
            <Check className="h-4 w-4" />
            Mark all as read
          </Button>
        </PageHeader>

        <Card className="overflow-hidden">
          <div className="divide-y divide-border">
            {isError ? (
              <p role="alert" className="flex flex-wrap items-center justify-between gap-2 p-5">
                Alerts unavailable. <Button onClick={() => void refetch()}>Retry</Button>
              </p>
            ) : isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="p-4 flex gap-4">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                </div>
              ))
            ) : alerts && alerts.length > 0 ? (
              alerts.map((alert) => (
                <article
                  key={alert.id}
                  className={`flex items-start gap-4 p-4 sm:p-6 ${alert.isRead ? "" : "bg-primary/5"}`}
                >
                  <div
                    aria-hidden="true"
                    className="hidden size-9 shrink-0 items-center justify-center rounded-full border bg-card text-primary sm:flex"
                  >
                    {getIcon(alert.type)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2 [overflow-wrap:anywhere]">
                    <div className="flex flex-wrap items-center gap-2">
                      {!alert.isRead && (
                        <span className="size-2 rounded-full bg-primary">
                          <span className="sr-only">Unread</span>
                        </span>
                      )}
                      <h2 className="min-w-0 text-base font-semibold">{alert.title}</h2>
                      <SeverityBadge severity={alert.severity} size="sm" />
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">{alert.message}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <time dateTime={alert.createdAt} className="text-xs text-muted-foreground">
                        {new Date(alert.createdAt).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </time>
                      {!alert.isRead && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={markingId !== null || markAllRead.isPending}
                          onClick={() => handleMarkRead(alert.id)}
                        >
                          {markingId === alert.id ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <Check />
                          )}
                          Mark read
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Bell className="mx-auto size-7 mb-3" />
                <p>No alerts yet.</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
