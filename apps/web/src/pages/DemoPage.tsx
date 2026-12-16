import { useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, CheckCircle2, Download, RotateCcw, ShieldCheck } from "lucide-react";
import pack from "@/components/landing/trail-pack.svg";
import { analyzeWebsiteDocument } from "../../../api/src/lib/websiteScanner";

const updates = [
  ["Describe the product image", 'alt="Orange hiking backpack"'],
  ["Link the privacy notice", '<a href="/privacy">Privacy policy</a>'],
  ["Add a content security policy", "Content-Security-Policy: default-src 'self'"],
  ["Write a search description", '<meta name="description" content="Shop our 22 L hiking pack.">'],
] as const;

function scan(selected: number[]) {
  const [alt, privacy, csp, description] = updates.map(([, value], i) => selected.includes(i) ? value : "");
  const headers: Record<string, string> = { "strict-transport-security": "max-age=31536000" };
  if (csp) headers["content-security-policy"] = csp.split(": ")[1];
  const html = [
    "<!doctype html>", '<html lang="en">', "<head><title>Trail pack</title>",
    description, "</head><body>", "<h1>Trail pack</h1>", '<img src="pack.jpg" ' + alt + ">",
    privacy, '<a href="/cookies">Cookie settings</a>', "</body></html>",
  ].filter(Boolean).join("\n");
  const input = { html, headers, country: "DE", status: 200, url: "https://shop.example.com/pack" };
  return { input, ...analyzeWebsiteDocument(input) };
}

const original = scan([]);

export default function DemoPage({ authEnabled }: { authEnabled: boolean }) {
  const [selected, setSelected] = useState<number[]>([]);
  const current = scan(selected);
  const removed = original.findings.filter(finding => !current.findings.some(f => f.title === finding.title));
  const report = JSON.stringify({
    sample: true, scope: "Fictional page, simulated response. No live requests or certification.",
    before: original, after: current, checksNoLongerFlagged: removed.map(f => f.title),
  }, null, 2);

  return (
    <div className="landing min-h-screen">
      <header className="border-b border-slate-200">
        <div className="landing-wrap flex items-center justify-between gap-3 py-5">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight"><ShieldCheck className="text-teal-800" /> BusinessShield</Link>
          <Link href={authEnabled ? "/sign-up" : "/"} className="flex items-center gap-2 text-sm font-semibold">
            {!authEnabled && <ArrowLeft size={16} />}{authEnabled ? "Create workspace" : "Home"}
          </Link>
        </div>
      </header>
      <main className="landing-wrap py-9 md:py-14">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-teal-800">Interactive demo · Sample data</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight md:text-5xl">Check a release before handoff</h1>
        <p className="mt-4 max-w-2xl leading-relaxed text-slate-600">Try changes to a fictional shop. Each change runs the scanner against sample HTML and headers in your browser. No site is contacted.</p>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_1.15fr]">
          <section className="min-w-0 rounded-2xl border border-slate-200 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-3">
              <img src={pack} alt="" className="size-16 rounded-xl bg-orange-50 p-1" />
              <div><h2 className="text-lg font-bold">Trail pack</h2><p className="text-sm text-slate-600">shop.example.com/pack</p></div>
            </div>
            <div className="mt-7 flex items-center justify-between">
              <h3 className="font-semibold">Proposed changes</h3>
              <button disabled={!selected.length} onClick={() => setSelected([])} className="flex min-h-11 items-center gap-1 text-sm text-teal-800 disabled:text-slate-500"><RotateCcw size={14} /> Reset</button>
            </div>
            {updates.map(([title, value], i) => (
              <label key={title} className="flex cursor-pointer items-start gap-3 border-t border-slate-200 py-4">
                <input type="checkbox" aria-label={title} checked={selected.includes(i)} className="mt-1 size-5 shrink-0 accent-teal-800" onChange={e => setSelected(e.target.checked ? [...selected, i] : selected.filter(id => id !== i))} />
                <span className="min-w-0"><span className="font-medium">{title}</span><code className="mt-1 block break-words text-xs leading-5 text-slate-600">{value}</code></span>
              </label>
            ))}
            <details className="border-t border-slate-200 pt-4 text-sm">
              <summary className="cursor-pointer font-semibold">View sample response</summary>
              <pre className="mt-3 whitespace-pre-wrap break-all rounded-xl bg-slate-100 p-4 text-xs leading-5">{Object.entries(current.input.headers).map(([k,v]) => k + ": " + v).join("\n") + "\n\n" + current.input.html}</pre>
            </details>
          </section>
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200">
            <div className="bg-[#102a38] p-6 text-white">
              <h2 className="font-semibold text-teal-200">Scan comparison</h2>
              <p role="status" className="mt-3 text-2xl font-bold">{current.findings.length} remaining · {removed.length} cleared</p>
              <p className="mt-2 text-sm text-slate-200">Before this release · {original.findings.length} findings</p>
            </div>
            <div className="divide-y divide-slate-200 px-6">
              {current.findings.map(f => <div className="py-5" key={f.title}>
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">{f.category} · {f.severity}</p>
                <h3 className="my-1 font-semibold">{f.title}</h3>
                <p className="text-sm leading-6 text-slate-600">{f.recommendation}</p>
              </div>)}
              {removed.map(f => <p key={f.title} className="flex items-center gap-2 py-4 text-sm text-teal-800"><CheckCircle2 size={18} className="shrink-0" />Cleared · {f.title}</p>)}
              <div className="py-5">
                <p className="mb-4 text-sm leading-6 text-slate-600">These checks cover selected signals on one page. Review content quality, keyboard navigation, privacy practices and policy choices separately.</p>
                <a download="businessshield-sample.json" href={"data:application/json;charset=utf-8," + encodeURIComponent(report)} className="landing-cta inline-flex"><Download size={16} /> Download comparison</a>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
