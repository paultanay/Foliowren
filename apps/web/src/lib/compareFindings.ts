import type { Scan, ScanFinding } from "@business-shield/api-client-react";

type Finding = Pick<ScanFinding, "category" | "title" | "evidence">;
type Sample = NonNullable<Finding["evidence"]>["samples"][number];
type Snapshot = Pick<Scan, "id" | "completedAt" | "documentHash">;

export type ElementChange = {
  check: string;
  before: number | null;
  after: number | null;
  new: Sample[];
  stillDetected: Sample[];
  noLongerDetected: Sample[];
  needsReview: boolean;
  review: { before: Sample[]; after: Sample[]; reason: string };
};

export type Comparison = {
  websiteId: number;
  categories: Scan["scanTypes"];
  note: string;
  scannerVersion: string;
  scopeHash: string;
  before: Snapshot;
  after: Snapshot;
  groups: { title: string; checks: string[] }[];
  elementChanges?: ElementChange[];
};

function indexSamples(finding?: Finding) {
  // Only an absent rule in a complete result establishes a zero count.
  const total = finding ? finding.evidence?.total ?? null : 0;
  const samples = finding?.evidence?.samples ?? [];
  const counts = new Map<string, number>();
  for (const { key } of samples) {
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const ambiguous = counts.size !== samples.length;
  const complete = total === samples.length && !ambiguous;
  return { total, samples, counts, ambiguous, complete };
}

type SampleIndex = ReturnType<typeof indexSamples>;

function classify(source: SampleIndex, other: SampleIndex) {
  const matched: Sample[] = [];
  const unmatched: Sample[] = [];
  const review: Sample[] = [];
  for (const sample of source.samples) {
    const key = sample.key;
    // The scanner assigns keys across the whole page before sampling. A
    // positive match survives sampling, but an omitted key may still be there.
    if (key && source.counts.get(key) === 1 && other.counts.get(key) === 1) {
      matched.push(sample);
    } else if (key && source.counts.get(key) === 1 && other.complete && !other.counts.has(key)) {
      unmatched.push(sample);
    } else {
      review.push(sample);
    }
  }
  return { matched, unmatched, review };
}

function compareElements(check: string, previous?: Finding, current?: Finding): ElementChange {
  const before = indexSamples(previous);
  const after = indexSamples(current);
  const prior = classify(before, after);
  const now = classify(after, before);
  const reasons = [];
  if (before.total == null || after.total == null) reasons.push("One scan lacks element evidence.");
  if ([before, after].some(side => side.total != null && side.total !== side.samples.length)) {
    reasons.push("Only a sample of affected elements was saved.");
  }
  if (before.ambiguous || after.ambiguous) reasons.push("Some elements lack unique identifiers.");
  return {
    check, before: before.total, after: after.total,
    new: now.unmatched, stillDetected: now.matched, noLongerDetected: prior.unmatched,
    needsReview: reasons.length > 0,
    review: { before: prior.review, after: now.review, reason: reasons.join(" ") },
  };
}

function byRule(findings: Finding[]) {
  return new Map(findings.map(f => [f.category + " · " + f.title, f]));
}

export function compareFindings(previous: Finding[], current: Finding[]) {
  const before = byRule(previous);
  const after = byRule(current);
  const groups = [
    { title: "New", checks: [...after.keys()].filter(key => !before.has(key)) },
    { title: "Still detected", checks: [...after.keys()].filter(key => before.has(key)) },
    { title: "No longer detected", checks: [...before.keys()].filter(key => !after.has(key)) },
  ];
  const elementChanges: ElementChange[] = [];
  for (const check of new Set([...after.keys(), ...before.keys()])) {
    const prior = before.get(check);
    const now = after.get(check);
    if (prior?.evidence || now?.evidence) elementChanges.push(compareElements(check, prior, now));
  }
  return { groups, elementChanges };
}
