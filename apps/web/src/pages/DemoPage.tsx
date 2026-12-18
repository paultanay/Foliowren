import { useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, CheckCircle2, Download, RotateCcw } from "lucide-react";
import { PublicHeader } from "@/components/PublicHeader";
import { Button } from "@/components/ui/button";
import { compareFindings } from "@/lib/compareFindings";
import pack from "@/components/landing/trail-pack.svg";
import { analyzeWebsiteDocument } from "../../../api/src/lib/websiteScanner";

const updates = [
  ["Describe the product image", 'alt="Orange hiking backpack"'],
  ["Link the privacy notice", '<a href="/privacy">Privacy policy</a>'],
  ["Add a content security policy", "Content-Security-Policy: default-src 'self'"],
  ["Write a search description", '<meta name="description" content="Shop our 22 L hiking pack.">'],
] as const;

function scan(selected: number[], removeJacketAlt = false) {
  const [alt, privacy, csp, description] = updates.map(([, value], i) => selected.includes(i) ? value : "");
  const headers: Record<string, string> = { "strict-transport-security": "max-age=31536000" };
  if (csp) headers["content-security-policy"] = csp.split(": ")[1];
  const html = [
    "<!doctype html>", '<html lang="en">', "<head><title>Trail pack</title>",
    description, "</head><body>", "<h1>Trail pack</h1>", '<img src="pack.jpg" ' + alt + ">",
    removeJacketAlt ? '<img src="jacket.jpg">' : '<img src="jacket.jpg" alt="Green rain jacket">',
    privacy, '<a href="/cookies">Cookie settings</a>', "</body></html>",
  ].filter(Boolean).join("\n");
  const input = { html, headers, country: "DE", status: 200, url: "https://shop.example.com/pack" };
  return { input, ...analyzeWebsiteDocument(input) };
}

const original = scan([]);

export default function DemoPage({ authEnabled }: { authEnabled: boolean }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [removeJacketAlt, setRemoveJacketAlt] = useState(false);
  const current = scan(selected, removeJacketAlt);
  const { elementChanges } = compareFindings(original.findings, current.findings);
  const removed = original.findings.filter(finding => !current.findings.some(f => f.title === finding.title));
  const report = JSON.stringify({
    sample: true, scope: "Fictional page, simulated response. No live requests or certification.",
    before: original, after: current, elementChanges, checksNoLongerFlagged: removed.map(f => f.title),
  }, null, 2);

  return (
    <>
      <PublicHeader>
        <Link href="/" className="flex items-center gap-1.5"><ArrowLeft size={16} /> Home</Link>
        {authEnabled && <Button asChild className="max-sm:px-3"><Link href="/sign-up">Sign up</Link></Button>}
      </PublicHeader>
      <main className="public-wrap py-10 md:py-14">
        <p className="eyebrow">Interactive demo</p>
        <h1 className="display-title">Try a release check.</h1>
        <p className="max-w-2xl leading-relaxed text-muted-foreground">
          Select a change to see which findings it clears. Foliowren checks a fictional shop’s HTML and headers in your browser. No live site is contacted.
        </p>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_1.15fr]">
          <section className="min-w-0 rounded-xl border bg-card p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-4">
              <img src={pack} alt="" className="size-16 rounded-lg bg-[#f6efde] p-1" />
              <div>
                <h2 className="font-serif text-2xl font-medium tracking-tight">Trail pack</h2>
                <p className="text-sm text-muted-foreground">shop.example.com/pack</p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between">
              <h3 className="font-semibold">Proposed changes</h3>
              <button disabled={!selected.length && !removeJacketAlt} onClick={() => { setSelected([]); setRemoveJacketAlt(false); }} className="flex min-h-11 items-center gap-1.5 text-sm text-primary disabled:text-muted-foreground">
                <RotateCcw size={14} /> Reset
              </button>
            </div>
            {updates.map(([title, value], i) => (
              <label key={title} className="flex cursor-pointer items-start gap-3 border-t py-4">
                <input type="checkbox" aria-label={title} checked={selected.includes(i)} className="mt-0.5 size-5 shrink-0 accent-primary" onChange={e => setSelected(e.target.checked ? [...selected, i] : selected.filter(id => id !== i))} />
                <span className="min-w-0">
                  <span className="font-medium">{title}</span>
                  <code className="mt-1 block text-xs leading-5 text-muted-foreground [overflow-wrap:anywhere]">{value}</code>
                </span>
              </label>
            ))}
            <div className="mb-5 rounded-lg bg-muted p-4 text-sm">
              <p className="font-semibold">Try a regression</p>
              <p className="mt-1 mb-3 leading-6 text-muted-foreground">Fix the pack image, then remove the description from a second image. Watch which file gets flagged.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => setRemoveJacketAlt(!removeJacketAlt)}>
                {removeJacketAlt ? "Restore jacket alt text" : "Remove jacket alt text"}
              </Button>
            </div>
            <details className="border-t pt-4 text-sm">
              <summary className="font-semibold text-primary">View sample response</summary>
              <pre className="mt-3 rounded-lg bg-muted p-4 text-xs leading-5 break-all whitespace-pre-wrap">{Object.entries(current.input.headers).map(([k,v]) => k + ": " + v).join("\n") + "\n\n" + current.input.html}</pre>
            </details>
            <a href="#comparison" className="mt-5 block text-sm font-semibold text-primary underline underline-offset-4 lg:hidden">
              View comparison ({removed.length} of {original.findings.length} cleared)
            </a>
          </section>
          <section id="comparison" className="min-w-0 overflow-hidden rounded-xl border bg-card">
            <div className="bg-primary p-5 text-primary-foreground sm:p-7">
              <h2 className="text-xs font-bold tracking-[0.16em] text-[#f5d693] uppercase">Scan comparison</h2>
              <p role="status" className="mt-3 font-serif text-2xl tracking-tight sm:text-3xl">{current.findings.length} remaining · {removed.length} cleared</p>
              <div aria-hidden="true" className="mt-3 flex gap-2">
                {original.findings.map((f, i) => <span key={f.title} className={`h-1 flex-1 rounded-full ${i < removed.length ? "bg-[#f5d693]" : "bg-white/25"}`} />)}
              </div>
            </div>
            <div className="divide-y px-5 sm:px-7">
              {current.findings.map(f => <div className="py-5" key={f.title}>
                <p className="eyebrow">{f.category} · {f.severity}</p>
                <h3 className="my-1 font-semibold">{f.title}</h3>
                <p className="text-sm leading-6 text-muted-foreground">{f.recommendation}</p>
                {removeJacketAlt && f.evidence && elementChanges.map(change => (
                  <ul className="mt-3 space-y-1 rounded-lg bg-muted p-3 text-sm font-medium" key={change.check}>
                    {change.new.map(item => <li key={item.key}>New · {item.key}</li>)}
                    {change.stillDetected.map(item => <li key={item.key}>Still detected · {item.key}</li>)}
                    {change.noLongerDetected.map(item => <li key={item.key} className="text-primary">No longer detected · {item.key}</li>)}
                  </ul>
                ))}
              </div>)}
              {removed.map(f => <p key={f.title} className="flex items-center gap-2 py-4 text-sm text-primary"><CheckCircle2 size={18} className="shrink-0" />Cleared · {f.title}</p>)}
              <div className="py-5">
                <p className="mb-4 text-sm leading-6 text-muted-foreground">These checks cover one page. Review content, keyboard navigation and privacy practices separately.</p>
                <Button asChild className="max-sm:w-full max-sm:px-2">
                  <a download="foliowren-sample.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(report)}>
                    <Download /> Download comparison
                  </a>
                </Button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
