import { expect, it } from "vitest";
import { buildReport } from "./report";

const scan = {
  id: 19,
  scanTypes: ["full"], isFull: null, scannerVersion: null, scopeHash: null, documentHash: null,
  completedAt: new Date("2023-07-04T11:54:00Z"),
  riskScore: 21,
  complianceScore: 79,
};
const website = { name: "Example", url: "https://example.com/" };
const finding = {
  id: 1, severity: "high", category: "security", title: "Missing header",
  description: "Header absent", recommendation: "Add the header",
  isFixed: false, wcagCriteria: null, evidence: null,
};

it("distinguishes the scan date from the generation date and handles absent scores", () => {
  const { executiveSummary, recommendations } = buildReport(
    { ...scan, riskScore: null, complianceScore: null }, website, [],
  );
  expect(executiveSummary).toContain("2023-07-04");
  expect(executiveSummary).toContain("#19");
  expect(executiveSummary).toContain("Exact check coverage unavailable");
  expect(executiveSummary).toContain(website.url);
  expect(executiveSummary).toMatch(/0 findings|no findings/i);
  expect(executiveSummary + recommendations).not.toMatch(/null|undefined|Priority|CI\/CD/);
});

it("includes lower-severity findings and references in priority order", () => {
  const { recommendations } = buildReport(scan, website, [
    { ...finding, id: 2, severity: "low", title: "Low priority", recommendation: null },
    { ...finding, id: 3, severity: "medium", category: "accessibility", title: "Form label", wcagCriteria: "WCAG 1.3.1" },
    finding,
  ]);
  expect(recommendations).toMatch(/Missing header.*Form label.*WCAG 1\.3\.1.*Low priority/s);
  expect(recommendations).toContain(finding.description);
  expect(recommendations).toContain(finding.recommendation);
  expect(recommendations).not.toContain("null");
  expect(recommendations).not.toContain("affected element");
});

it("counts a rule once and lists only its stored examples when evidence is truncated", () => {
  const samples = Array.from({ length: 25 }, (_, index) => ({
    element: `<img src="/photo-${index}.png">`, key: `private-key-${index}`,
  }));
  const imageFinding = {
    ...finding, category: "accessibility", title: "Images missing alt attributes",
    element: samples[0].element, evidence: { total: 42, samples },
  };
  const { executiveSummary, recommendations } = buildReport(scan, website, [imageFinding]);
  expect(executiveSummary).toContain("1 finding · 1 open");
  expect(recommendations).toContain("42 affected elements · Showing 25 of 42");
  expect(recommendations.match(/<img[^>]*>/g)).toEqual(samples.map(sample => sample.element));
  expect(recommendations).not.toContain("private-key");
});

it("retains the original element for marked fixes without repeating the recommendation", () => {
  const element = '<script src="http://example.com/app.js"></script>';
  const { recommendations } = buildReport(scan, website, [{
    ...finding, isFixed: true, title: "Mixed-content script detected",
    evidence: { total: 1, samples: [{ element, key: null }] },
  }]);
  expect(recommendations).toMatch(/MARKED FIXED.*1 affected element\n/s);
  expect(recommendations).toContain(element);
  expect(recommendations).not.toContain("Showing");
  expect(recommendations).not.toContain(finding.recommendation);
});

it("distinguishes marked fixes from open work without changing scan scores", () => {
  const { executiveSummary, recommendations, riskScore, complianceScore } = buildReport(scan, website, [
    { ...finding, severity: "critical", isFixed: true },
  ]);
  expect([riskScore, complianceScore]).toEqual([21, 79]);
  expect(executiveSummary).toMatch(/0 open/i);
  expect(executiveSummary).toMatch(/1 marked fixed/i);
  expect(recommendations).toContain(finding.title);
  expect(recommendations).not.toContain(finding.recommendation);
});

it("keeps credentials and tracking parameters out of the export", () => {
  const { executiveSummary } = buildReport(scan, {
    name: "Example", url: "https://user:password@example.com/shop?token=secret#fragment",
  }, []);
  expect(executiveSummary).toContain("https://example.com/shop");
  expect(executiveSummary).not.toMatch(/password|secret|fragment/);
});
