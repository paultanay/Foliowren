import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { useListPolicies, useGeneratePolicy, useListWebsites, useDeletePolicy, getListPoliciesQueryKey, type Policy } from "@business-shield/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { FileSignature, Copy, FileText, Plus, CheckCircle2, Loader2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { downloadDocument } from "@/lib/downloadDocument";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

const POLICY_TYPES = [
  { value: "privacy_policy", label: "Privacy Policy", desc: "Data collection disclosure draft for review" },
  { value: "cookie_policy", label: "Cookie Policy", desc: "Cookie categories, consent, and opt-out instructions" },
  { value: "accessibility_statement", label: "Accessibility Statement", desc: "Accessibility status and accommodation contact" },
  { value: "terms_of_service", label: "Terms of Service", desc: "User agreement, liability, and intellectual property" },
] as const;

const POLICY_ICONS: Record<string, typeof FileText> = {
  privacy_policy: FileSignature,
  cookie_policy: FileText,
  accessibility_statement: CheckCircle2,
  terms_of_service: FileText,
};

function PolicyIcon({ type, className }: { type: string; className?: string }) {
  const Icon = POLICY_ICONS[type] ?? FileText;
  return <Icon className={className} />;
}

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

  const policyTypeLabels: Record<string, string> = Object.fromEntries(
    POLICY_TYPES.map((p) => [p.value, p.label])
  );

  return (
    <AppLayout>
      <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8">
        <PageHeader
          title="Policy Generator"
          description="Structured policy drafts based on your saved website profile."
          actions={
            <Button onClick={() => setGenerateOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Generate Policy
            </Button>
          }
        />

        {/* Generate dialog */}
        <Dialog open={generateOpen} onOpenChange={(o) => { setGenerateOpen(o); if (!o) resetForm(); }}>
          <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-2">
                <FileSignature className="h-5 w-5 text-primary" />
                <DialogTitle>Generate New Policy</DialogTitle>
              </div>
              <DialogDescription>
                Complete the bracketed fields and verify each statement before publishing.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleGenerate} className="min-w-0 space-y-5 py-2">
              <div className="space-y-2">
                <Label>Policy Type</Label>
                <div className="grid grid-cols-2 gap-2">
                  {POLICY_TYPES.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      aria-pressed={policyType === p.value}
                      onClick={() => setPolicyType(p.value)}
                      className={`text-left rounded-xl border p-3 transition-colors ${
                        policyType === p.value
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-border/80"
                      }`}
                    >
                      <PolicyIcon type={p.value} className="h-5 w-5 text-primary mb-2" />
                      <p className="text-xs font-semibold">{p.label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{p.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="policy-website">Website</Label>
                {sitesError ? (
                  <Button type="button" variant="outline" onClick={() => reloadSites()}>Retry loading websites</Button>
                ) : !loadingSites && !websites.length ? (
                  <Link href="/websites" className="block text-sm underline">Add a website to create a draft</Link>
                ) : (
                  <Select value={websiteId} onValueChange={setWebsiteId} disabled={loadingSites}>
                    <SelectTrigger id="policy-website">
                      <SelectValue placeholder="Select a website..." />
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
                <Label htmlFor="company">Company / Organization Name</Label>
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

              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => { setGenerateOpen(false); resetForm(); }}>Cancel</Button>
                <Button type="submit" disabled={!websiteId || !companyName.trim() || sitesError || generatePolicy.isPending} className="gap-2">
                  {generatePolicy.isPending ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Generating...</>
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
            policies.map((policy, i) => (
              <motion.div
                key={policy.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
              >
                <Card className="overflow-hidden hover:border-primary/20 transition-colors">
                  <CardContent className="p-0 flex flex-col lg:flex-row [overflow-wrap:anywhere]">
                    {/* Sidebar */}
                    <div className="p-6 bg-muted/20 border-r border-border lg:w-72 flex-shrink-0 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <PolicyIcon type={policy.type} className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-semibold leading-tight">{policy.title}</h3>
                          <Badge variant="outline" className="mt-1.5 text-xs">
                            {policyTypeLabels[policy.type] || policy.type}
                          </Badge>
                        </div>
                      </div>

                      <div className="text-sm space-y-2 text-muted-foreground pt-3 border-t border-border">
                        {policy.companyName && (
                          <p><span className="font-medium text-foreground">Company:</span> {policy.companyName}</p>
                        )}
                        {policy.websiteUrl && (
                          <p className="truncate"><span className="font-medium text-foreground">Site:</span> {policy.websiteUrl}</p>
                        )}
                        <p><span className="font-medium text-foreground">Generated:</span> {new Date(policy.createdAt).toLocaleDateString()}</p>
                      </div>

                      <div className="pt-3 flex gap-2 flex-col">
                        <Button
                          variant="outline"
                          className="w-full text-xs h-9 gap-2"
                          onClick={() => copyContent(policy)}
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy Text
                        </Button>
                        <Button
                          variant="outline"
                          className="w-full text-xs h-9 gap-2"
                          onClick={() => exportPolicy(policy)}
                        >
                          <Download className="h-3.5 w-3.5" /> Export HTML
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" className="text-xs text-destructive" disabled={deletePolicy.isPending}>Delete draft</Button>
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
                              <AlertDialogAction onClick={() => deletePolicy.mutate({ id: policy.id })}>Delete draft</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>

                    {/* Content preview */}
                    <div className="min-w-0 max-h-96 overflow-y-auto lg:flex-1 p-6 bg-background/50">
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <p className="whitespace-pre-wrap text-sm text-muted-foreground leading-relaxed">
                          {policy.content || "Content preview not available."}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          ) : (
            <div className="text-center py-20 border border-dashed border-border rounded-2xl bg-card/30">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/30 mx-auto mb-4">
                <FileSignature className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No policies generated yet</h3>
              <p className="text-muted-foreground text-sm mb-6 max-w-sm mx-auto">
                Generate structured Privacy Policies, Cookie Policies, and Terms of Service drafts for review.
              </p>
              <Button onClick={() => setGenerateOpen(true)} className="gap-2">
                <FileSignature className="h-4 w-4" />
                Generate Your First Policy
              </Button>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
