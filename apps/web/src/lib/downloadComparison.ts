import type { Comparison, ElementChange } from "./compareFindings";
import { downloadDocument } from "./downloadDocument.ts";

function samples(label: string, items: ElementChange["new"]) {
  if (!items.length) return "";
  return [label, ...items.map(item => "  " + item.element)].join("\n");
}

function elementSection(change: ElementChange) {
  return {
    heading: change.check,
    text: [
      `Affected elements before: ${change.before ?? "unknown"} · after: ${change.after ?? "unknown"}`,
      samples("New", change.new),
      samples("Still detected", change.stillDetected),
      samples("No longer detected", change.noLongerDetected),
      change.needsReview && `Needs review. ${change.review.reason}`,
      samples("Unmatched examples before", change.review.before),
      samples("Unmatched examples after", change.review.after),
    ].filter(Boolean).join("\n\n"),
  };
}

function scanLabel(scan: Comparison["before"]) {
  return `Scan #${scan.id}${scan.completedAt ? " · " + scan.completedAt : ""}`;
}

export function comparisonDocument(comparison: Comparison, siteName?: string) {
  const { websiteId, before, after, groups, elementChanges, categories, scannerVersion } = comparison;
  return {
    filename: `comparison-${before.id}-${after.id}`,
    title: `${siteName || "Website #" + websiteId} - Release comparison`,
    createdAt: new Date().toISOString(),
    sections: [
      {
        heading: "Checks on this page",
        text: [
          `Before: ${scanLabel(before)}\nAfter: ${scanLabel(after)}`,
          `Rules v${scannerVersion} · ${categories.join(", ")}`,
          groups.map(group => `${group.title} · ${group.checks.length}`).join("   /   "),
          comparison.note,
        ].join("\n\n"),
      },
      ...(elementChanges ?? []).map(elementSection),
      ...groups.filter(group => group.checks.length).map(group => ({
        heading: `Checks · ${group.title}`,
        text: group.checks.join("\n"),
      })),
      {
        heading: "Scan records",
        text: [
          "SHA-256 fingerprints",
          "Page and check configuration: " + comparison.scopeHash,
          "Before: " + (before.documentHash ?? "unavailable"),
          "After: " + (after.documentHash ?? "unavailable"),
        ].join("\n"),
      },
    ],
  };
}

export function downloadComparison(comparison: Comparison, siteName?: string) {
  downloadDocument(comparisonDocument(comparison, siteName));
}
