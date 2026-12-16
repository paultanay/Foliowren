import {
  Accessibility,
  ArrowDown,
  ArrowRight,
  ChevronDown,
  FileSearch,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  TextSearch,
} from "lucide-react";
import { Link } from "wouter";
import { SampleFinding } from "@/components/landing/SampleFinding";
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
    title: "Search previews",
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
    "Does BusinessShield change my site?",
    "BusinessShield reads the response and suggests fixes. Your team decides what to change and publishes it through your usual process.",
  ],
  [
    "Can I run BusinessShield myself?",
    "The project uses the MIT license. Running the full workspace requires a web server, PostgreSQL and Clerk for authentication. Hosting and service costs depend on your setup.",
  ],
];

function Brand() {
  return (
    <a
      href="#top"
      className="flex items-center gap-2 text-xl font-bold tracking-[-0.045em]"
    >
      <ShieldCheck
        size={30}
        className="fill-teal-100 text-teal-800"
        strokeWidth={2.3}
      />
      BusinessShield
    </a>
  );
}

function DemoLink() {
  return (
    <Link className="landing-cta" href="/demo">
      Explore the demo <ArrowRight size={18} />
    </Link>
  );
}

export function LandingPage({ authEnabled = true }: { authEnabled?: boolean }) {
  return (
    <div className="landing" id="top">
      <a className="sr-only focus:not-sr-only" href="#main">
        Skip to content
      </a>
      <header className="border-b border-slate-200">
        <div className="landing-wrap flex flex-wrap items-center justify-between gap-3 py-4">
          <Brand />
          <nav
            aria-label="Product"
            className="order-last flex w-full justify-between gap-4 text-sm font-medium sm:justify-center sm:gap-9 lg:order-none lg:w-auto"
          >
            <a href="#coverage">Coverage</a>
            <a href="#workflow">How it works</a>
            <a href="#faq">FAQ</a>
          </nav>
          {authEnabled ? (
            <nav
              aria-label="Account"
              className="flex items-center gap-5 text-sm font-semibold"
            >
              <Link href="/sign-in">Sign in</Link>
              <Link
                className="landing-cta hidden sm:inline-flex"
                href="/sign-up"
              >
                Create account
              </Link>
            </nav>
          ) : (
            <Link href="/demo" className="landing-cta inline-flex">
              <span className="hidden sm:inline">Open demo</span>
              <span className="sm:hidden">Demo</span>{" "}
              <ArrowRight className="hidden sm:inline" size={16} />
            </Link>
          )}
        </div>
      </header>

      <main id="main">
        <div className="landing-wrap landing-hero">
          <div>
            <p className="landing-eyebrow flex items-center gap-2">
              <ScanLine size={18} /> Open-source website scanner
            </p>
            <h1>
              Website checks <span>you can explain.</span>
            </h1>
            <p className="landing-intro">
              Check a page’s HTML and headers before a client handoff. See what
              triggered each finding and how to fix it.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <DemoLink />
              <a
                href="#workflow"
                className="hidden sm:inline-flex items-center gap-2 text-sm font-semibold"
              >
                How it works <ArrowDown size={16} />
              </a>
            </div>
            <p className="mt-4 text-sm text-slate-600">
              Sample data · No sign-in required
            </p>
          </div>
          <SampleFinding />
        </div>

        <section
          id="coverage"
          aria-labelledby="coverage-title"
          className="landing-coverage"
        >
          <div className="landing-wrap">
            <h2 id="coverage-title" className="landing-eyebrow">
              What a scan checks
            </h2>
            <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {checks.map(({ icon: Icon, title, description }) => (
                <div key={title}>
                  <h3 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
                    <Icon className="text-teal-800" size={22} /> {title}
                  </h3>
                  <p className="mt-2 text-[0.95rem] leading-6 text-slate-600">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="workflow"
          aria-labelledby="workflow-title"
          className="landing-wrap landing-split"
        >
          <div>
            <p className="landing-eyebrow">How it works</p>
            <h2 id="workflow-title">From first scan to follow-up.</h2>
          </div>
          <ol className="grid gap-8">
            {steps.map(([title, description], index) => (
              <li key={title} className="flex gap-5">
                <span
                  aria-hidden="true"
                  className="mt-0.5 font-mono font-semibold text-teal-800"
                >
                  0{index + 1}
                </span>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">
                    {title}
                  </h3>
                  <p className="mt-1.5 leading-7 text-slate-600">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="faq"
          aria-labelledby="faq-title"
          className="landing-wrap landing-split border-t border-slate-200"
        >
          <div>
            <p className="landing-eyebrow">FAQ</p>
            <h2 id="faq-title">Common questions</h2>
          </div>
          <div className="-mt-5">
            {questions.map(([question, answer]) => (
              <details
                key={question}
                className="group border-b border-slate-200"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-5 font-semibold">
                  {question}{" "}
                  <ChevronDown
                    className="shrink-0 group-open:rotate-180"
                    size={18}
                  />
                </summary>
                <p className="pb-5 leading-7 text-slate-600">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="landing-coverage">
          <div className="landing-wrap flex flex-wrap items-center justify-between gap-6">
            <h2 className="text-3xl font-semibold tracking-tight">
              Try a sample scan review.
            </h2>
            <DemoLink />
          </div>
        </section>
      </main>
      <footer className="landing-wrap flex flex-wrap items-center justify-between gap-4 py-8">
        <Brand />
        <p className="text-sm text-slate-600">
          MIT license · Automated checks require human review.
        </p>
      </footer>
    </div>
  );
}
