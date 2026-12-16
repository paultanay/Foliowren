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
  isFixed: false, wcagCriteria: null,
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
