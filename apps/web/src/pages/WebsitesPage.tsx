import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useListWebsites, useCreateWebsite, getListWebsitesQueryKey, getGetOnboardingStatusQueryKey, type OnboardingStatus } from "@business-shield/api-client-react";
import { validWebsiteInput } from "@/lib/websiteInput";
import { Link } from "wouter";
import { Plus, Globe, Loader2, ArrowRight } from "lucide-react";
import { StatusBadge } from "@/components/shared/SeverityBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toaster";
import { Switch } from "@/components/ui/switch";
import { ScoreRing } from "@/components/shared/ScoreRing";

export function WebsitesPage() {
  const { data: websites, isLoading, isError, refetch } = useListWebsites();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [monitor, setMonitor] = useState(false);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createWebsite = useCreateWebsite({
    mutation: {
      onSuccess: () => {
        toast({ title: "Website added", description: "Open the website to run its first scan." });
        queryClient.invalidateQueries({ queryKey: getListWebsitesQueryKey() });
        setOpen(false);
        setName("");
        setUrl("");
        setMonitor(false);
      },
    },
  });

  function openWebsiteForm() {
    const profile = websites?.length === 0
      ? queryClient.getQueryData<OnboardingStatus>(getGetOnboardingStatusQueryKey())?.organization
      : undefined;
    setName(profile?.name ?? "");
    setUrl(profile?.websiteUrl ?? "");
    setMonitor(false);
    createWebsite.reset();
    setOpen(true);
  }

  const validUrl = validWebsiteInput(url.trim());
  const canSubmit = name.trim().length > 0 && validUrl && !createWebsite.isPending;
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    createWebsite.mutate({ data: { name: name.trim(), url: url.trim(), monitoringEnabled: monitor, scanFrequency: "weekly" } });
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Websites"
          description="Open a website to run a scan or review past results."
          actions={websites?.length !== 0 && (
            <Button onClick={openWebsiteForm} disabled={isLoading || isError || createWebsite.isPending} className="gap-2">
              <Plus className="h-4 w-4" />
              Add website
            </Button>
          )}
        />

        {websites && websites.length > 0 && (
          <dl className="grid grid-cols-3 divide-x border-y py-4">
            {[
              ["Score 80 or higher", websites.filter(w => w.complianceScore != null && w.complianceScore >= 80).length],
              ["Score below 80", websites.filter(w => w.complianceScore != null && w.complianceScore < 80).length],
              ["Never scanned", websites.filter(w => !w.lastScannedAt).length],
            ].map(([label, count]) => (
              <div key={label} className="flex flex-col px-2 first:pl-0 sm:px-6">
                <dt className="flex-1 text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-2 font-serif text-3xl tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
        )}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add website</DialogTitle>
              <DialogDescription>
                Add a public HTTP or HTTPS page you have permission to check. Leave out secrets and private query parameters.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name">Website name</Label>
                <Input id="name" maxLength={160} placeholder="Acme Corp" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="url">URL</Label>
                <Input id="url" type="url" aria-invalid={!!url && !validUrl} placeholder="https://example.com" value={url} onChange={(e) => setUrl(e.target.value)} required />
                {url && !validUrl && <p role="alert" className="text-sm text-destructive">
                  Enter a public HTTP or HTTPS URL without credentials or a custom port.
                </p>}
              </div>
              <div className="flex items-center space-x-2 pt-2">
                <Switch id="monitor" checked={monitor} onCheckedChange={setMonitor} />
                <Label htmlFor="monitor">Request weekly scans (requires a running worker)</Label>
              </div>
              {createWebsite.isError && <p role="alert" className="text-sm text-destructive">
                Could not add website. Check the page address and your connection, then try again.
              </p>}
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={!canSubmit} className="gap-2">
                  {createWebsite.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Add website
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Website grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {isError ? <p role="alert">Sites unavailable. <Button onClick={() => void refetch()}>Retry</Button></p> : isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-xl" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                  <Skeleton className="h-24 w-full" />
                </CardContent>
              </Card>
            ))
          ) : websites && websites.length > 0 ? (
            websites.map(site => (
              <Link key={site.id} href={`/websites/${site.id}`} className="group rounded-xl">
                <Card className="flex h-full flex-col p-5 transition-colors group-hover:border-primary/50">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="truncate font-serif text-2xl leading-tight">{site.name}</h2>
                    <StatusBadge status={site.status} />
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{site.url}</p>
                  <div className="my-5 grid flex-1 grid-cols-2 items-center border-y py-5">
                    {site.complianceScore == null && site.riskScore == null ? (
                      <p className="col-span-full text-center text-sm text-muted-foreground">No scores available yet</p>
                    ) : (
                      <>
                        <ScoreRing label="Check score" score={site.complianceScore} />
                        <ScoreRing label="Risk score" score={site.riskScore} risk />
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div>
                      <p>{site.lastScannedAt ? "Last scan " + new Date(site.lastScannedAt).toLocaleDateString() : "Never scanned"}</p>
                      <p className="mt-1 text-muted-foreground">{site.monitoringEnabled ? "Schedule requested" : "Manual scans only"}</p>
                    </div>
                    <ArrowRight className="size-4 text-primary" />
                  </div>
                </Card>
              </Link>
            ))
          ) : (
            <Card className="col-span-full px-5 py-14 text-center">
              <Globe aria-hidden="true" className="mx-auto mb-5 size-8 text-primary" />
              <h2 className="mb-2 font-serif text-3xl">No websites added</h2>
              <p className="mx-auto mb-6 max-w-sm text-sm text-muted-foreground">
                Add a public page you have permission to scan.
              </p>
              <Button onClick={openWebsiteForm} disabled={createWebsite.isPending}>
                <Plus className="size-4" />
                Add your first website
              </Button>
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
