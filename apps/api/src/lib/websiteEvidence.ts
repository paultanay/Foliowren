import { parse, type DefaultTreeAdapterTypes } from "parse5";

type Attrs = Map<string, string>;
type Control = { tag: string; attrs: Attrs };

// Evidence is displayed as text. Never persist an entire tag, inline handler,
// input value, or URL query from a page.
function snippet(tag: string, attrs: Attrs) {
  const allowed = tag === "img" || tag === "script" ? ["src"] : ["name", "type"];
  let result = "<" + tag;
  for (const name of allowed) {
    let value = attrs.get(name);
    if (!value) continue;
    if (name === "src") {
      value = value.split(/[?#]/, 1)[0];
      if (value.includes("@") || /^(data|blob):/i.test(value)) continue;
    }
    result += ` ${name}="${value.slice(0, 120).replace(/[<>"\x00-\x1f]/g, "")}"`;
  }
  return result + (tag === "script" ? "></script>" : ">");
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
  let imageWithoutAlt: string | undefined;
  let mixedScript: string | undefined;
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
        if (/^http:\/\//i.test(attrs.get("src") ?? "")) mixedScript ??= snippet(tag, attrs);
        continue;
      }
      if (tag === "style" || tag === "template") continue;
      if (tag === "img" && !attrs.has("alt")) imageWithoutAlt ??= snippet(tag, attrs);
      if (tag === "meta" && attrs.get("name")?.toLowerCase() === "description" && attrs.get("content")) {
        hasDescription = true;
      }
      if (tag === "label") {
        const target = attrs.get("for");
        if (target) labels.add(target);
        else inLabel = true;
      }
      if (!inLabel && ["input", "textarea", "select"].includes(tag)) controls.push({ tag, attrs });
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

  const unlabeled = controls.find(({ attrs }) => {
    const type = attrs.get("type")?.toLowerCase() ?? "";
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) return false;
    return !attrs.get("aria-label") && !attrs.get("aria-labelledby") && !labels.has(attrs.get("id") ?? "");
  });
  const linkTexts = links.map((parts) => parts.join(" ").replace(/\s+/g, " "));
  return {
    hasDescription,
    imageWithoutAlt,
    mixedScript,
    unlabeledControl: unlabeled && snippet(unlabeled.tag, unlabeled.attrs),
    hasPrivacyLink: linkTexts.some((link) => /privacy|data[ -]protection/i.test(link)),
    hasOptOutLink: linkTexts.some((link) => /do not sell|do not share|limit use of sensitive|privacy choices/i.test(link)),
    hasCookieControls: linkTexts.some((link) => /cookie|consent/i.test(link)) ||
      buttons.some((parts) => /cookie|consent/i.test(parts.join(" "))),
  };
}
