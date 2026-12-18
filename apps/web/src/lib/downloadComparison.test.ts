import { test } from "node:test";
import assert from "node:assert/strict";
import { comparisonDocument } from "./downloadComparison.ts";
import { formatDocument } from "./downloadDocument.ts";
import type { Comparison } from "./compareFindings.ts";

const comparison: Comparison = {
  websiteId: 8, categories: ["accessibility"], scannerVersion: "2", scopeHash: "scope",
  note: "Check changes manually.",
  before: { id: 11, documentHash: "previous" },
  after: { id: 12, documentHash: "current" },
  groups: [{ title: "Still detected", checks: ["Images missing alt attributes"] }],
  elementChanges: [{
    check: "Images missing alt attributes", before: 1, after: 1,
    new: [{ key: "internal-id", element: '<img src="coat.jpg">' }],
    stillDetected: [],
    noLongerDetected: [{ key: "old-id", element: '<img src="pack.jpg">' }],
    needsReview: false,
    review: { before: [], after: [], reason: "" },
  }],
};

test("printable comparisons distinguish changed elements without embedding page markup or match keys", () => {
  const report = comparisonDocument(comparison, "Shop <script>");
  assert.equal(report.filename, "comparison-11-12");
  const html = formatDocument(report);
  assert.match(html, /Shop &lt;script&gt;/);
  assert.match(html, /New[^]*coat\.jpg/);
  assert.match(html, /No longer detected[^]*pack\.jpg/);
  assert.match(html, /Check changes manually/);
  assert.doesNotMatch(html, /<img|<script|internal-id|old-id|Invalid Date/);
});

test("uncertain and legacy comparisons do not imply that a fix was verified", () => {
  const change = comparison.elementChanges![0];
  const report = comparisonDocument({
    ...comparison,
    elementChanges: [{ ...change, needsReview: true, before: null, new: [], noLongerDetected: [],
      review: { before: [], after: change.new, reason: "Incomplete evidence" } }],
  });
  const text = formatDocument(report, "txt");
  assert.match(text, /Needs review/);
  assert.match(text, /Incomplete evidence/);
  assert.match(text, /coat\.jpg/);
  assert.doesNotMatch(text, /null|undefined|verified fix/i);
  const legacy = comparisonDocument({ ...comparison, elementChanges: undefined });
  assert.match(formatDocument(legacy), /Images missing alt attributes/);
});
