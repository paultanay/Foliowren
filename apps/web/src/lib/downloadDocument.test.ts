import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDocument } from "./downloadDocument.ts";

const draft = {
  filename: "policy-1",
  title: "Draft for <b>Example</b>",
  createdAt: "2026-01-01T00:00:00Z",
  sections: [{ heading: "Review & update", text: "A &amp; B\nAdd a <label>" }],
};

test("HTML exports keep user titles, notes and scanned markup as literal text", () => {
  const html = formatDocument(draft);
  assert.doesNotMatch(html, /<b>|<label>/);
  assert.match(html, /Draft for &lt;b&gt;Example&lt;\/b&gt;/);
  assert.match(html, /Review &amp; update/);
  assert.match(html, /A &amp;amp; B\nAdd a &lt;label&gt;/);
});

test("text downloads preserve line breaks and literal characters", () => {
  const text = formatDocument(draft, "txt");
  assert.ok(text.startsWith("Draft for <b>Example</b>"));
  assert.ok(text.endsWith("Review & update\nA &amp; B\nAdd a <label>"));
});
