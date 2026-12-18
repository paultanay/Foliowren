import { parse, type DefaultTreeAdapterTypes } from "parse5";

type Attrs = Map<string, string>;
type Control = { tag: string; attrs: Attrs; inLabel?: boolean };

export type FindingEvidence = {
  total: number;
  samples: { element: string; key: string | null }[];
};

const SAMPLE_LIMIT = 25;
const CREDENTIAL_MARKER = /(?:^|[^a-z0-9])(?:api[-_]?key|token|secret|signature|sessionid|password)[^a-z0-9]/i;
const INPUT_TYPES = new Set([
  "checkbox", "color", "date", "datetime-local", "email", "file", "month", "number",
  "password", "radio", "range", "search", "tel", "text", "time", "url", "week",
]);

// Reconstruct a snippet from a small allowlist. Never store a partial identifier,
// form value, handler, URL credentials, query, fragment or non-HTTP scheme.
function safeIdentifier(attribute: "src" | "name", raw: string): string | null {
  const value = attribute === "src" ? raw.split(/[?#]/, 1)[0] : raw;
  if (!value || value.length > 120) return null;
  // Err on the side of hiding opaque tokens, even if some are just asset hashes.
  if (/[\w-]{32,}/.test(value) || CREDENTIAL_MARKER.test(value)) return null;
  if (attribute === "name") return /^[\w.[\]-]+$/.test(value) ? value : null;
  return /^(?:(?:https?:)?\/\/[\w.-]+(?::\d+)?(?=\/|$))?[\w./~-]*$/i.test(value) ? value : null;
}

function ruleEvidence(attribute: "src" | "name") {
  const counts = new Map<string, number>();
  const samples: FindingEvidence["samples"] = [];
  let total = 0;

  function observe(tag: string, attrs: Attrs, affected: boolean) {
    // Even passing elements and occurrences after the cap can make a key ambiguous.
    const key = safeIdentifier(attribute, attrs.get(attribute) ?? "");
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!affected) return;
    total++;
    if (samples.length >= SAMPLE_LIMIT) return;
    let element = "<" + tag;
    if (key) element += ` ${attribute}="${key}"`;
    const type = attrs.get("type")?.toLowerCase();
    if (tag === "input" && type && INPUT_TYPES.has(type)) element += ` type="${type}"`;
    element += tag === "script" ? "></script>" : ">";
    samples.push({ element, key });
  }

  function result(): FindingEvidence | undefined {
    if (!total) return;
    for (const sample of samples) {
      if (sample.key && counts.get(sample.key) !== 1) sample.key = null;
    }
    return { total, samples };
  }

  return { observe, result };
}

type Frame = {
  node: DefaultTreeAdapterTypes.Node;
  inLabel?: boolean;
  text?: string[];
};

// Parse once, without executing scripts or fetching subresources. Use a stack
// so the depth of a document doesn't determine our own call stack depth.
export function collectWebsiteEvidence(html: string) {
  const stack: Frame[] = [{ node: parse(html) }];
  const labels = new Set<string>();
  const controls: Control[] = [];
  const links: string[][] = [];
  const buttons: string[][] = [];
  const images = ruleEvidence("src");
  const scripts = ruleEvidence("src");
  const unlabeled = ruleEvidence("name");
  let hasDescription = false;

  while (stack.length) {
    const frame = stack.pop()!;
    const { node } = frame;
    let { inLabel, text } = frame;
    if ("value" in node) text?.push(node.value);
    if (!("childNodes" in node)) continue;
    if ("tagName" in node) {
      const tag = node.tagName;
      const attrs = new Map(node.attrs.map(({ name, value }) => [name, value.trim()]));
      if (tag === "script") {
        scripts.observe(tag, attrs, /^http:\/\//i.test(attrs.get("src") ?? ""));
        continue;
      }
      if (tag === "style" || tag === "template") continue;
      if (tag === "img") images.observe(tag, attrs, !attrs.has("alt"));
      if (tag === "meta" && attrs.get("name")?.toLowerCase() === "description" && attrs.get("content")) {
        hasDescription = true;
      }
      if (tag === "label") {
        const target = attrs.get("for");
        if (target) labels.add(target);
        else inLabel = true;
      }
      if (["input", "textarea", "select"].includes(tag)) controls.push({ tag, attrs, inLabel });
      if ((tag === "a" && attrs.has("href")) || tag === "button") {
        text = [attrs.get("aria-label") ?? "", attrs.get("href") ?? ""];
        if (tag === "a") links.push(text);
        else buttons.push(text);
      }
    }
    for (let i = node.childNodes.length - 1; i >= 0; i--) {
      stack.push({ node: node.childNodes[i], inLabel, text });
    }
  }

  for (const { tag, attrs, inLabel } of controls) {
    const type = attrs.get("type")?.toLowerCase() ?? "";
    const exempt = ["hidden", "submit", "button", "reset", "image"].includes(type);
    const labeled = inLabel || attrs.get("aria-label") || attrs.get("aria-labelledby") || labels.has(attrs.get("id") ?? "");
    unlabeled.observe(tag, attrs, !exempt && !labeled);
  }
  const linkTexts = links.map((parts) => parts.join(" ").replace(/\s+/g, " "));
  return {
    hasDescription,
    imageWithoutAlt: images.result(),
    mixedScript: scripts.result(),
    unlabeledControl: unlabeled.result(),
    hasPrivacyLink: linkTexts.some((link) => /privacy|data[ -]protection/i.test(link)),
    hasOptOutLink: linkTexts.some((link) => /do not sell|do not share|limit use of sensitive|privacy choices/i.test(link)),
    hasCookieControls: linkTexts.some((link) => /cookie|consent/i.test(link)) ||
      buttons.some((parts) => /cookie|consent/i.test(parts.join(" "))),
  };
}
