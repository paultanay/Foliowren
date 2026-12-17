import { Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { useListWebsites, getListWebsitesQueryKey, getGetWebsiteQueryKey, useUpsertMonitoringConfig, getGetMonitoringConfigQueryKey } from "@business-shield/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toaster";
import { useQueryClient } from "@tanstack/react-query";

export function MonitoringPage() {
  const { data: websites, isLoading, isError, refetch } = useListWebsites();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateConfig = useUpsertMonitoringConfig({
    mutation: {
      onSuccess: (_, variables) => {
        toast({ title: "Schedule saved" });
        queryClient.invalidateQueries({ queryKey: getListWebsitesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetWebsiteQueryKey(variables.id) });
        queryClient.invalidateQueries({ queryKey: getGetMonitoringConfigQueryKey(variables.id) });
      },
      onError: (err) => {
        toast({ title: "Could not save schedule", description: err.message, variant: "destructive" });
      }
    }
  });

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Scan schedules"
          description="Scheduled scans require an active website and a running worker."
          actions={<Button variant="outline" asChild><Link href="/alerts">View alerts</Link></Button>}
        />

        <div className="space-y-4">
          {isError ? <p role="alert">Schedules unavailable. <Button onClick={() => void refetch()}>Retry</Button></p> : isLoading ? (
            <Skeleton className="h-36 w-full" />
          ) : websites?.length ? (
            <Card className="divide-y">
              {websites.map(site => (
                <CardContent key={site.id} className="grid items-center gap-5 p-5 md:grid-cols-[1fr_auto_auto] sm:p-6">
                  <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                    <h2 className="font-serif text-2xl leading-tight"><Link className="hover:underline" href={`/websites/${site.id}`}>{site.name}</Link></h2>
                    <p className="text-sm text-muted-foreground">{site.url}</p>
                    {site.monitoringEnabled && <p role="status" className="text-sm font-medium text-primary">
                      {site.status === "paused" ? "Website paused" : site.nextScanAt ? "Scheduled for " + new Date(site.nextScanAt).toLocaleString() : "Awaiting worker"}
                    </p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch id={`monitor-${site.id}`} checked={site.monitoringEnabled}
                      onCheckedChange={enabled => updateConfig.mutate({ id: site.id, data: { enabled } })}
                      disabled={updateConfig.isPending} />
                    <Label htmlFor={`monitor-${site.id}`}>
                      {site.monitoringEnabled ? "Schedule requested" : "Manual scans only"}
                      <span className="sr-only"> for {site.name}</span>
                    </Label>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`frequency-${site.id}`} className="text-muted-foreground">
                      Scan frequency<span className="sr-only"> for {site.name}</span>
                    </Label>
                    <Select value={site.scanFrequency || "weekly"} disabled={!site.monitoringEnabled || updateConfig.isPending}
                      onValueChange={frequency => {
                        if (frequency === "hourly" || frequency === "daily" || frequency === "weekly" || frequency === "monthly")
                          updateConfig.mutate({ id: site.id, data: { frequency } });
                      }}>
                      <SelectTrigger id={`frequency-${site.id}`} className="w-full md:w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hourly">Hourly</SelectItem>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              ))}
            </Card>
          ) : (
            <Card className="px-5 py-14 text-center">
              <Globe aria-hidden="true" className="mx-auto mb-5 size-8 text-primary" />
              <h2 className="mb-2 font-serif text-3xl">No websites added</h2>
              <p className="mb-6 text-sm text-muted-foreground">Add a website to schedule regular scans.</p>
              <Button asChild><Link href="/websites">Go to websites</Link></Button>
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
