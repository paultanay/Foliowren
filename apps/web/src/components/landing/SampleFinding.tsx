import { useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  CodeXml,
  LockKeyhole,
  Mountain,
} from "lucide-react";
import pack from "./trail-pack.svg";

export function SampleFinding() {
  const [after, setAfter] = useState(false);

  return (
    <section
      aria-label="Sample finding for a fictional shop"
      className="sample-finding"
    >
      <div className="sample-shop" aria-hidden="true">
        <div className="sample-browser">
          <span className="browser-dots" />
          <LockKeyhole size={12} /> shop.example.com
        </div>
        <div className="sample-product">
          <div className="sample-photo">
            <img
              src={pack}
              width={200}
              height={200}
              alt="Orange hiking backpack"
            />
          </div>
          <div className="sample-description">
            <div className="flex items-center gap-1.5">
              <Mountain size={19} strokeWidth={2.5} />
              <span className="text-[0.7rem] font-bold tracking-[0.17em]">
                RIDGELINE
              </span>
            </div>
            <p className="mt-2 font-semibold tracking-tight">Trail pack</p>
            <p className="text-sm text-muted-foreground">Burnt orange · 22 L</p>
            <div className="mt-5 flex gap-2">
              <span className="size-4 rounded-full bg-orange-600 outline outline-offset-2 outline-orange-600" />
              <span className="size-4 rounded-full bg-primary" />
              <span className="size-4 rounded-full bg-stone-400" />
            </div>
          </div>
        </div>
      </div>
      <div className="sample-inspector">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CodeXml size={17} className="text-[#f5d693]" />
            Sample finding
          </h2>
          <div
            role="group"
            aria-label="Compare example HTML"
            className="sample-switch"
          >
            <button aria-pressed={!after} onClick={() => setAfter(false)}>
              Before
            </button>
            <button aria-pressed={after} onClick={() => setAfter(true)}>
              After
            </button>
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true" className="grid">
          {[false, true].map((fixed) => (
            <div
              key={String(fixed)}
              className={
                fixed === after
                  ? "col-start-1 row-start-1"
                  : "col-start-1 row-start-1 invisible"
              }
            >
              <code className="sample-code">
                &lt;img src=<span>&quot;pack.jpg&quot;</span>
                {fixed && (
                  <>
                    {" "}
                    alt=<span>&quot;Orange hiking backpack&quot;</span>
                  </>
                )}
                &gt;
              </code>
              <p className="flex items-start gap-2 text-sm leading-5">
                {fixed ? (
                  <>
                    <CheckCircle2
                      className="mt-0.5 shrink-0 text-[#f5d693]"
                      size={16}
                    />
                    Alt attribute found. Review the wording.
                  </>
                ) : (
                  <>
                    <CircleAlert
                      className="mt-0.5 shrink-0 text-orange-300"
                      size={16}
                    />
                    Missing alt text. Describe the product image.
                  </>
                )}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
