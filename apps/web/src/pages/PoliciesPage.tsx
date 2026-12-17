import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { useListPolicies, useGeneratePolicy, useListWebsites, useDeletePolicy, getListPoliciesQueryKey, type Policy } from "@business-shield/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { FileSignature, Copy, Plus, Loader2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { downloadDocument } from "@/lib/downloadDocument";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/toaster";

const POLICY_TYPES = [
  { value: "privacy_policy", label: "Privacy policy", desc: "Data collection, use and retention" },
  { value: "cookie_policy", label: "Cookie policy", desc: "Storage, consent and controls" },
  { value: "accessibility_statement", label: "Accessibility statement", desc: "Known barriers and support" },
  { value: "terms_of_service", label: "Terms of service", desc: "Accounts, payments and ownership" },
] as const;

export function PoliciesPage() {
  const { data: policies, isLoading, isError, refetch } = useListPolicies();
  const { data: websites = [], isLoading: loadingSites, isError: sitesError, refetch: reloadSites } = useListWebsites();
  const [generateOpen, setGenerateOpen] = useState(false);
  const [policyType, setPolicyType] = useState<Policy["type"]>("privacy_policy");
  const [websiteId, setWebsiteId] = useState<string>("");
  const [companyName, setCompanyName] = useState("");
  const [notes, setNotes] = useState("");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const generatePolicy = useGeneratePolicy({
    mutation: {
      onSuccess: () => {
        toast({ title: "Policy draft generated", description: "Review the draft before publishing it." });
        queryClient.invalidateQueries({ queryKey: getListPoliciesQueryKey() });
        setGenerateOpen(false);
        resetForm();
      },
      onError: (err) => {
        toast({ title: "Generation failed", description: err.message, variant: "destructive" });
      },
    },
  });

  const deletePolicy = useDeletePolicy({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPoliciesQueryKey() });
        toast({ title: "Draft deleted" });
      },
      onError: (err) => toast({ title: "Could not delete draft", description: err.message, variant: "destructive" }),
    },
  });

  function resetForm() {
    setNotes("");
    setPolicyType("privacy_policy");
    setWebsiteId("");
    setCompanyName("");
  }

  function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    const site = websites.find((w) => String(w.id) === websiteId);
    if (!site) {
      toast({
        title: "Select a website",
        description: "Choose a website before generating a policy draft.",
        variant: "destructive",
      });
      return;
    }

    if (!companyName.trim() || generatePolicy.isPending) return;
    generatePolicy.mutate({
      data: {
        type: policyType,
        websiteId: site.id,
        websiteUrl: site.url,
        companyName: companyName.trim(),
        additionalContext: notes.trim() || undefined,
      },
    });
  }

  async function copyContent(policy: Policy) {
    try {
      await navigator.clipboard.writeText(policy.content);
      toast({ title: "Draft text copied" });
    } catch {
      toast({ title: "Could not copy text", description: "Select the text in the preview or export the draft.", variant: "destructive" });
    }
  }

  function exportPolicy(policy: Policy) {
    downloadDocument({
      filename: `policy-${policy.id}`,
      title: policy.title,
      createdAt: policy.createdAt,
      sections: [{ heading: "Draft for review", text: policy.content }],
    });
  }

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
        <PageHeader
          title="Policy drafts"
          description="Create a draft from a saved website. Verify the details before you publish it."
          actions={policies?.length !== 0 && (
            <Button onClick={() => setGenerateOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Generate policy
            </Button>
          )}
        />

        <Dialog open={generateOpen} onOpenChange={(o) => { setGenerateOpen(o); if (!o) resetForm(); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Generate policy</DialogTitle>
              <DialogDescription>
                Choose a template and fill in the bracketed fields in your exported draft.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleGenerate} className="min-w-0 space-y-5 py-2">
              <fieldset className="min-w-0 space-y-2">
                <legend className="text-sm font-medium">Policy type</legend>
                <div className="grid gap-2 min-[360px]:grid-cols-2">
                  {POLICY_TYPES.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      aria-pressed={policyType === p.value}
                      onClick={() => setPolicyType(p.value)}
                      className={`rounded-lg border p-2.5 text-left transition-colors [overflow-wrap:anywhere] sm:p-3 ${
                        policyType === p.value
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted"
                      }`}
                    >
                      <span className="block text-sm font-medium">{p.label}</span>
                      <span className="mt-1 block text-xs leading-4 text-muted-foreground">{p.desc}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="space-y-2">
                <Label htmlFor="policy-website">Website</Label>
                {sitesError ? (
                  <Button type="button" variant="outline" onClick={() => reloadSites()}>Retry loading websites</Button>
                ) : !loadingSites && !websites.length ? (
                  <Link href="/websites" className="block text-sm underline">Add a website to create a draft</Link>
                ) : (
                  <Select value={websiteId} onValueChange={setWebsiteId} disabled={loadingSites}>
                    <SelectTrigger id="policy-website">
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
                <Label htmlFor="company">Company or organization name</Label>
                <Input
                  id="company"
                  placeholder="Acme Corp"
                  required
                  maxLength={200}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Review notes (optional)</Label>
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000}
                  placeholder="Questions to resolve, services to check or verified contacts" />
                <p className="text-xs text-muted-foreground">Notes appear in the draft and exported file. Leave out sensitive information.</p>
              </div>

              <DialogFooter className="gap-2 sm:space-x-0">
                <Button type="button" variant="ghost" onClick={() => { setGenerateOpen(false); resetForm(); }}>Cancel</Button>
                <Button type="submit" disabled={!websiteId || !companyName.trim() || sitesError || generatePolicy.isPending} className="gap-2">
                  {generatePolicy.isPending ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Generating…</>
                  ) : (
                    <><FileSignature className="h-4 w-4" /> Generate</>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <div className="grid grid-cols-1 gap-6">
          {isError ? (
            <div role="alert" className="space-y-3">
              <p>Could not load policy drafts.</p>
              <Button variant="outline" onClick={() => refetch()}>Retry</Button>
            </div>
          ) : isLoading ? (
            Array.from({ length: 2 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6 space-y-4">
                  <Skeleton className="h-6 w-1/4" />
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-32 w-full" />
                </CardContent>
              </Card>
            ))
          ) : policies && policies.length > 0 ? (
            policies.map(policy => (
              <Card key={policy.id} className="grid [overflow-wrap:anywhere] lg:grid-cols-[18rem_1fr]">
                <div className="space-y-4 border-b p-5 lg:border-r lg:border-b-0">
                  <h2 className="font-serif text-2xl leading-tight">{policy.title}</h2>
                  <dl className="space-y-2 text-sm">
                    {policy.companyName && (
                      <div>
                        <dt className="text-muted-foreground">Company</dt>
                        <dd>{policy.companyName}</dd>
                      </div>
                    )}
                    {policy.websiteUrl && (
                      <div>
                        <dt className="text-muted-foreground">Website</dt>
                        <dd>{policy.websiteUrl}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-muted-foreground">Generated</dt>
                      <dd>{new Date(policy.createdAt).toLocaleDateString()}</dd>
                    </div>
                  </dl>
                  <div className="grid gap-2">
                    <Button variant="outline" onClick={() => copyContent(policy)}>
                      <Copy /> Copy text
                    </Button>
                    <Button variant="outline" onClick={() => exportPolicy(policy)}>
                      <Download /> Export HTML
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" className="text-destructive hover:bg-destructive/5 hover:text-destructive" disabled={deletePolicy.isPending}>Delete draft</Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this draft?</AlertDialogTitle>
                          <AlertDialogDescription className="[overflow-wrap:anywhere]">
                            This permanently deletes {policy.title}, generated {new Date(policy.createdAt).toLocaleString()}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deletePolicy.mutate({ id: policy.id })}>Delete draft</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
                <div className="max-h-[30rem] min-w-0 overflow-y-auto p-5 sm:p-6">
                  <p className="max-w-prose text-sm leading-relaxed whitespace-pre-wrap">
                    {policy.content || "Content preview unavailable."}
                  </p>
                </div>
              </Card>
            ))
          ) : (
            <Card className="px-5 py-14 text-center">
              <FileSignature aria-hidden="true" className="mx-auto mb-5 size-8 text-primary" />
              <h2 className="mb-2 font-serif text-3xl">No policy drafts yet</h2>
              <p className="mx-auto mb-6 max-w-sm text-sm text-muted-foreground">
                Start with a privacy policy, cookie policy, accessibility statement or terms of service.
              </p>
              <Button onClick={() => setGenerateOpen(true)}>
                <Plus className="size-4" />
                Generate policy
              </Button>
            </Card>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
