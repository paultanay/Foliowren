import { Accessibility, ArrowDown, ArrowRight, ChevronDown, FileSearch, LockKeyhole, TextSearch } from "lucide-react";
import { Link } from "wouter";
import { Brand } from "@/components/Brand";
import { DemoLink, PublicHeader } from "@/components/PublicHeader";
import { SampleFinding } from "@/components/landing/SampleFinding";
import { Button } from "@/components/ui/button";
import valley from "@/components/landing/valley.webp";
import "@/components/landing/landing.css";

const checks = [
  {
    icon: Accessibility,
    title: "Accessibility",
    description:
      "Find images without alt attributes and form fields that may need labels.",
  },
  {
    icon: LockKeyhole,
    title: "Security headers",
    description:
      "Check for missing Content Security Policy and Strict Transport Security headers.",
  },
  {
    icon: FileSearch,
    title: "Privacy notices",
    description:
      "Look for policy links and cookie controls based on your privacy settings.",
  },
  {
    icon: TextSearch,
    title: "Search descriptions",
    description: "Spot a missing or empty meta description in the page HTML.",
  },
];

const steps = [
  [
    "Choose a page",
    "Add a public URL you have permission to test. Start a scan to check the response headers and HTML.",
  ],
  [
    "Review the findings",
    "See what triggered each finding, how urgent it may be and what your team can do next.",
  ],
  [
    "Check the fix",
    "After you publish a change, scan the page again. Review the new result before telling a client the issue is resolved.",
  ],
];

const questions = [
  [
    "Does one scan cover the entire site?",
    "Each scan checks a single URL. Add other important pages separately. Content loaded later by JavaScript may be missing from the initial HTML.",
  ],
  [
    "What does a clean scan mean?",
    "The automated checks found no issues in the response they examined. You still need to test interactions, review content and confirm how your site handles personal data. A scan cannot establish legal compliance.",
  ],
  [
    "Can Foliowren change my site?",
    "No. Foliowren reads the response and suggests fixes. Your team decides what to change and publishes it through your usual process.",
  ],
  [
    "Can I run Foliowren myself?",
    "The project uses the MIT license. Running the full workspace requires a web server, PostgreSQL and Clerk for authentication. Hosting and service costs depend on your setup.",
  ],
];

export function LandingPage({ authEnabled = true }: { authEnabled?: boolean }) {
  return (
    <div id="top">
      <a className="sr-only focus:not-sr-only" href="#main">Skip to content</a>
      <PublicHeader home>
        {authEnabled ? (
          <>
            <Link href="/sign-in">Sign in</Link>
            <Button asChild className="max-sm:px-3">
              <Link href="/sign-up">Sign up<ArrowRight className="max-sm:hidden" /></Link>
            </Button>
          </>
        ) : (
          <Button asChild><Link href="/demo">Open demo <ArrowRight /></Link></Button>
        )}
      </PublicHeader>
      <main id="main">
        <div className="public-wrap landing-hero">
          <div>
            <p className="eyebrow">Website release checks</p>
            <h1 className="display-title">Find the issues.<br /><em>Show the fixes.</em></h1>
            <p className="max-w-[28rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
              Check a page for accessibility, privacy, security and search issues. Scan it again after a change and share exactly what improved.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <DemoLink />
              <a href="#workflow" className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                How it works <ArrowDown size={15} />
              </a>
            </div>
          </div>
          <img className="hero-print" alt="A wren watching over a river valley from a pine branch" src={valley} width="1536" height="1024" fetchPriority="high" />
        </div>

        <section id="coverage" aria-label="What we check" className="border-y bg-secondary/60">
          <div className="public-wrap grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12 lg:py-14">
            {checks.map(({ icon: Icon, title, description }) => (
              <div key={title}>
                <Icon className="mb-4 text-primary" strokeWidth={1.65} size={25} aria-hidden />
                <h2 className="font-serif text-2xl font-medium tracking-tight">{title}</h2>
                <p className="mt-1 text-[0.95rem] leading-relaxed text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="workflow" className="public-wrap landing-split">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="display-title">A record of each change.</h2>
            <ol className="mt-8 grid gap-6">
              {steps.map(([title, description], index) => (
                <li key={title} className="flex gap-5">
                  <span aria-hidden="true" className="mt-0.5 font-serif text-xl italic text-[#885719]">0{index + 1}</span>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 max-w-md leading-relaxed text-muted-foreground">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <SampleFinding />
        </section>

        <section id="faq" className="public-wrap landing-split border-t">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 className="display-title">Common questions</h2>
          </div>
          <div className="lg:-mt-5">
            {questions.map(([question, answer]) => (
              <details key={question} className="group border-b">
                <summary className="flex list-none items-center justify-between gap-3 py-5 font-semibold hover:text-primary">
                  {question}<ChevronDown className="shrink-0 group-open:rotate-180" size={18} />
                </summary>
                <p className="pb-5 leading-7 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t">
        <div className="public-wrap flex flex-wrap items-center justify-between gap-5 py-9">
          <a href="#top"><Brand /></a>
          <Link href="/demo" className="flex items-center gap-2 text-sm font-semibold text-primary">Try a sample scan <ArrowRight size={16} /></Link>
        </div>
      </footer>
    </div>
  );
}
