import type { Scan, ScanFinding, Website } from "@business-shield/db";

type Finding = Pick<ScanFinding,
  "id" | "severity" | "category" | "title" | "description" | "recommendation" | "wcagCriteria" | "isFixed" | "evidence"
>;

const priorities = ["critical", "high", "medium", "low", "info"];

function affectedElements(evidence: Finding["evidence"]) {
  if (!evidence) return [];
  const { total, samples } = evidence;
  const limit = samples.length < total ? ` · Showing ${samples.length} of ${total}` : "";
  return [
    `${total} affected element${total === 1 ? "" : "s"}${limit}`,
    ...samples.map(({ element }, index) => `  ${index + 1}. ${element}`),
  ];
}

function siteLabel(url: string) {
  try {
    const parsed = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    return parsed.origin + parsed.pathname;
  } catch {
    return "URL unavailable";
  }
}

export function buildReport(
  scan: Pick<Scan, "id" | "completedAt" | "riskScore" | "complianceScore" |
    "scanTypes" | "isFull" | "scannerVersion" | "documentHash" | "scopeHash">,
  website: Pick<Website, "name" | "url">,
  findings: Finding[],
) {
  const open = findings.filter((finding) => !finding.isFixed);
  const fixed = findings.filter((finding) => finding.isFixed);
  const count = findings.length;
  const executiveSummary = [
    `Scan #${scan.id} of ${siteLabel(website.url)}`,
    scan.isFull == null || !scan.scannerVersion
      ? "Legacy scan · Exact check coverage unavailable"
      : `${scan.isFull ? "Full" : "Partial"} scan · ${scan.scanTypes.join(", ")} · Rules v${scan.scannerVersion}`,
    scan.completedAt ? `Completed ${scan.completedAt.toISOString()}` : "Completion date unavailable",
    `${count} finding${count === 1 ? "" : "s"} · ${open.length} open · ${fixed.length} marked fixed at report creation`,
    "Scores reflect the original automated checks on one page. A full assessment requires manual review.",
    scan.scopeHash && `Check configuration SHA-256 · ${scan.scopeHash}`,
    scan.documentHash && `Document SHA-256 · ${scan.documentHash}`,
  ].filter(Boolean).join("\n");

  const sections: string[] = [];
  for (const severity of new Set([...priorities, ...open.map((item) => item.severity)])) {
    const group = open.filter((item) => item.severity === severity);
    if (!group.length) continue;
    sections.push(`${severity.toUpperCase()} · ${group.length} open`);
    for (const item of group) {
      sections.push([
        `#${item.id} · ${item.category} · ${item.title}`,
        item.description,
        item.wcagCriteria,
        item.recommendation && `Next step - ${item.recommendation}`,
        ...affectedElements(item.evidence),
      ].filter(Boolean).join("\n"));
    }
  }
  if (fixed.length) {
    sections.push("MARKED FIXED · Verify these changes in a new scan.");
    sections.push(fixed.flatMap((item) => [
      `#${item.id} · ${item.severity} · ${item.title}`,
      ...affectedElements(item.evidence),
    ]).join("\n"));
  }
  if (!count) sections.push("No findings recorded. Review other pages and interactions manually.");

  return {
    title: `${website.name} - Scan #${scan.id}`,
    status: "ready",
    riskScore: scan.riskScore,
    complianceScore: scan.complianceScore,
    executiveSummary,
    recommendations: sections.join("\n\n"),
  };
}
