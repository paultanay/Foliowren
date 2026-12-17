import { useState, useEffect, useRef } from "react";
import { Brand } from "@/components/Brand";
import { cn } from "@/lib/utils";
import { useCompleteOnboarding, type OrganizationProfile, type OnboardingInput } from "@business-shield/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validWebsiteInput } from "@/lib/websiteInput";
import {
  Shield, Building2, Globe2, CheckCircle2, ArrowRight, ChevronLeft,
  Heart, CreditCard, ShoppingCart, Code2, Scale, Tv, GraduationCap, Handshake,
  Lock, FileCheck, Server, PersonStanding,
} from "lucide-react";
import { Link, useLocation } from "wouter";

const STEPS = ["Organization", "Industry", "Location and size", "Review topics", "Summary"] as const;

const INDUSTRIES = [
  { value: "healthcare", label: "Healthcare", icon: Heart, desc: "Clinics, hospitals, health tech, telemedicine" },
  { value: "fintech", label: "Fintech", icon: CreditCard, desc: "Banking, payments, lending, crypto" },
  { value: "ecommerce", label: "E-commerce", icon: ShoppingCart, desc: "Online retail, marketplaces, DTC brands" },
  { value: "saas", label: "SaaS", icon: Code2, desc: "B2B software, APIs, developer tools" },
  { value: "legal", label: "Legal", icon: Scale, desc: "Law firms, legaltech, compliance consulting" },
  { value: "media", label: "Media", icon: Tv, desc: "Publishing, streaming, content platforms" },
  { value: "education", label: "Education", icon: GraduationCap, desc: "EdTech, universities, e-learning" },
  { value: "nonprofit", label: "Nonprofit", icon: Handshake, desc: "Charities, NGOs, foundations" },
  { value: "other", label: "Other", icon: Building2, desc: "Other industries" },
];

const COUNTRIES = [
  { value: "US", label: "United States" },
  { value: "GB", label: "United Kingdom" },
  { value: "DE", label: "Germany" },
  { value: "FR", label: "France" },
  { value: "NL", label: "Netherlands" },
  { value: "CA", label: "Canada" },
  { value: "AU", label: "Australia" },
  { value: "IN", label: "India" },
  { value: "SG", label: "Singapore" },
  { value: "JP", label: "Japan" },
  { value: "BR", label: "Brazil" },
  { value: "EU", label: "European Union (other)" },
  { value: "OTHER", label: "Other" },
];

const TEAM_SIZES = [
  { value: "1-10", label: "1-10" },
  { value: "11-50", label: "11-50" },
  { value: "51-200", label: "51-200" },
  { value: "200+", label: "200+" },
  { value: "enterprise", label: "Enterprise" },
];

const CONCERNS = [
  { value: "gdpr", label: "GDPR", icon: Globe2, desc: "EU privacy regulation" },
  { value: "ccpa", label: "CCPA", icon: Lock, desc: "California privacy law" },
  { value: "hipaa", label: "HIPAA", icon: Heart, desc: "US healthcare data" },
  { value: "pci", label: "PCI-DSS", icon: CreditCard, desc: "Payment card security" },
  { value: "wcag", label: "WCAG / ADA", icon: PersonStanding, desc: "Web accessibility" },
  { value: "iso27001", label: "ISO 27001", icon: Server, desc: "Information security" },
  { value: "sox", label: "SOX", icon: FileCheck, desc: "Financial reporting" },
  { value: "soc2", label: "SOC 2", icon: Shield, desc: "Service organization controls" },
];

// Auto-suggest concerns based on industry + country
function suggestConcerns(industry: string, country: string): string[] {
  const isEU = ["DE", "FR", "NL", "GB", "EU", "BE", "SE", "DK", "FI", "IE", "PL", "AT", "ES", "IT", "PT"].includes(country);
  const suggestions: string[] = [];
  if (isEU) suggestions.push("gdpr");
  if (country === "US") suggestions.push("ccpa");
  if (industry === "healthcare") suggestions.push("hipaa");
  if (industry === "fintech") suggestions.push("pci", "soc2");
  if (industry === "saas") suggestions.push("soc2");
  if (["education", "saas", "ecommerce"].includes(industry)) suggestions.push("wcag");
  return suggestions;
}


export function OnboardingPage({ onComplete }: { onComplete: (profile: OrganizationProfile) => void }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [industry, setIndustry] = useState("");
  const [country, setCountry] = useState("");
  const [size, setSize] = useState("");
  const [editedConcerns, setEditedConcerns] = useState<string[] | null>(null);
  const concerns = editedConcerns ?? suggestConcerns(industry, country);
  const validUrl = !websiteUrl.trim() || validWebsiteInput(websiteUrl.trim());
  const [, setLocation] = useLocation();

  const completeOnboarding = useCompleteOnboarding();

  const toggleConcern = (v: string) => {
    setEditedConcerns(concerns.includes(v) ? concerns.filter(c => c !== v) : [...concerns, v]);
  };

  const canNext = [
    name.trim().length >= 2 && validUrl,
    industry !== "",
    country !== "" && size !== "",
    true,
    true,
  ][step];

  function handleFinish() {
    completeOnboarding.mutate({
      data: {
        name: name.trim(),
        industry: industry as OnboardingInput["industry"],
        country,
        size: size as OnboardingInput["size"],
        primaryConcerns: concerns,
        websiteUrl: websiteUrl.trim() || undefined,
      },
    }, { onSuccess: (profile) => { onComplete(profile); setLocation("/websites"); } });
  }

  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (step > 0) title.current?.focus();
  }, [step]);

  const lastStep = step === STEPS.length - 1;
  const [heading, description] = [
    ["Tell us about your organization", "We’ll use these details to prefill your first website. You can edit them before adding it."],
    ["Which industry fits best?", "Your industry helps us suggest review topics and calculate risk scores."],
    ["Where do you operate?", "Choose your primary jurisdiction and team size. Location helps us select privacy checks."],
    ["What should we review?", "GDPR and CCPA selections can add privacy checks. Other topics are for manual review."],
    ["Review your profile", "Use Back to edit your answers. You’ll add your first website after saving."],
  ][step];

  function option(active: boolean) {
    return cn("rounded-lg border px-3 py-2.5 text-sm transition-colors",
      active ? "border-primary bg-primary/5 font-medium text-primary" : "hover:bg-muted");
  }

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-8 sm:py-12">
      <Link href="/" className="inline-flex"><Brand /></Link>
      <div className="mt-7 grid gap-6 md:mt-14 md:grid-cols-[13rem_1fr] md:gap-10">
        <div className="md:pt-6">
          <p className="flex justify-between text-sm text-muted-foreground">
            <span className="font-medium text-primary">Profile setup</span>
            <span aria-live="polite">Step {step + 1} of {STEPS.length}</span>
          </p>
          <ol aria-label="Setup progress" className="mt-3 flex gap-1.5 md:mt-6 md:flex-col md:gap-5">
            {STEPS.map((label, i) => (
              <li key={label} aria-current={i === step ? "step" : undefined}
                className={cn("flex flex-1 items-center gap-3 text-sm", i === step ? "font-semibold text-primary" : "text-muted-foreground")}>
                <span className={cn("h-1 w-full rounded-full md:hidden", i <= step ? "bg-primary" : "bg-border")} />
                <span className={cn("hidden size-7 place-items-center rounded-full border text-xs tabular-nums md:grid",
                  i === step && "border-primary bg-primary text-primary-foreground", i < step && "border-primary/20 bg-primary/5 text-primary")}>
                  {i < step ? <CheckCircle2 className="size-4" /> : i + 1}
                </span>
                <span className="sr-only md:not-sr-only">{label}</span>
              </li>
            ))}
          </ol>
        </div>
        <form className="min-w-0 rounded-xl border bg-card p-5 sm:p-8" onSubmit={e => {
          e.preventDefault();
          if (!canNext || completeOnboarding.isPending) return;
          if (lastStep) handleFinish();
          else setStep(step + 1);
        }}>
          <h1 ref={title} tabIndex={-1} className="font-serif text-3xl text-balance leading-tight outline-none sm:text-4xl">{heading}</h1>
          <p className="mt-2 mb-6 text-sm leading-relaxed text-muted-foreground">{description}</p>
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <label htmlFor="org-name" className="mb-2 block text-sm font-medium">Organization name</label>
                <Input id="org-name" required minLength={2} maxLength={160} value={name} autoComplete="organization"
                  onChange={e => setName(e.target.value)} placeholder="Acme Inc." className="h-11" autoFocus />
              </div>
              <div>
                <label htmlFor="org-url" className="mb-2 block text-sm font-medium">
                  Website URL <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <Input id="org-url" aria-invalid={!validUrl} value={websiteUrl}
                  onChange={e => setWebsiteUrl(e.target.value)} type="url" placeholder="https://yourcompany.com" className="h-11" />
                {!validUrl && <p role="alert" className="mt-2 text-sm text-destructive">
                  Enter a public HTTP or HTTPS URL without credentials or a custom port.
                </p>}
              </div>
            </div>
          )}

          {(step === 1 || step === 3) && (
            <div className={cn("grid gap-2 sm:gap-3", step === 1 ? "grid-cols-2 sm:grid-cols-3" : "sm:grid-cols-2")}>
              {(step === 1 ? INDUSTRIES : CONCERNS).map(item => {
                const selected = step === 1 ? industry === item.value : concerns.includes(item.value);
                return (
                  <button type="button" key={item.value} aria-pressed={selected}
                    onClick={() => step === 1 ? setIndustry(item.value) : toggleConcern(item.value)}
                    className={cn(option(selected), "flex flex-col items-start text-left", step === 3 && "flex-row gap-3")}>
                    <item.icon className="my-1 size-4 shrink-0 text-primary" />
                    <span className="block flex-1 font-medium [overflow-wrap:anywhere]">
                      {item.label}
                      <span className="mt-1 block text-xs font-normal leading-4 text-muted-foreground">{item.desc}</span>
                    </span>
                    {step === 3 && selected && <CheckCircle2 className="mt-1 size-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <fieldset>
                <legend className="mb-3 text-sm font-medium">Primary jurisdiction</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {COUNTRIES.map(c => (
                    <button type="button" key={c.value} aria-pressed={country === c.value}
                      onClick={() => setCountry(c.value)} className={cn(option(country === c.value), "text-left")}>
                      {c.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-3 text-sm font-medium">Team size</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TEAM_SIZES.map(team => (
                    <button key={team.value} type="button" aria-pressed={size === team.value}
                      onClick={() => setSize(team.value)} className={option(size === team.value)}>
                      {team.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {lastStep && (
            <div className="space-y-5">
              <dl className="divide-y border-y text-sm">
                {[
                  ["Organization", name.trim()],
                  ["Website", websiteUrl.trim() || "Add later"],
                  ["Industry", INDUSTRIES.find(i => i.value === industry)?.label],
                  ["Jurisdiction", COUNTRIES.find(c => c.value === country)?.label],
                  ["Team size", TEAM_SIZES.find(t => t.value === size)?.label],
                  ["Review topics", CONCERNS.filter(c => concerns.includes(c.value)).map(c => c.label).join(", ") || "None selected"],
                ].map(([label, value]) => (
                  <div key={label} className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium [overflow-wrap:anywhere]">{value}</dd>
                  </div>
                ))}
              </dl>
              {completeOnboarding.isError && <p role="alert" className="text-sm text-destructive">
                Could not save the profile. Check the website address and your connection, then try again.
              </p>}
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-2">
            {step > 0 && <Button type="button" variant="ghost" disabled={completeOnboarding.isPending} onClick={() => setStep(step - 1)}>
              <ChevronLeft className="size-4" /> Back
            </Button>}
            <Button type="submit" className="ml-auto" disabled={!canNext || completeOnboarding.isPending}>
              {lastStep ? completeOnboarding.isPending ? "Saving…" : "Save and go to websites" : "Continue"}
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
