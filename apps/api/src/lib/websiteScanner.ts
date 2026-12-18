import { collectWebsiteEvidence, type FindingEvidence } from "./websiteEvidence";
import { resolveCoverageProfile, type CoverageProfile } from "./complianceCoverage";

export type { FindingEvidence };
export type FindingCategory = "accessibility" | "ssl" | "security" | "privacy" | "seo" | "performance" | "legal";
export type FindingSeverity = "critical" | "high" | "medium" | "low" | "info";

export type ScannerFinding = {
  category: FindingCategory;
  severity: FindingSeverity;
  title: string;
  description: string;
  recommendation: string;
  wcagCriteria?: string | null;
  element?: string | null;
  evidence?: FindingEvidence;
  codeSnippet?: string | null;
};

export type HeaderInput = Headers | Record<string, string | string[] | undefined>;

export type WebsiteDocumentInput = {
  url: string;
  finalUrl?: string;
  status: number;
  headers: HeaderInput;
  html: string;
  scanTypes?: string[];
  industry?: string;
  country?: string | null;
  primaryConcerns?: string[];
};

export type ScanScores = {
  riskScore: number;
  complianceScore: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
};

export type WebsiteScanAnalysis = {
  finalUrl: string;
  coverage: CoverageProfile;
  frameworkLabel: string;
  findings: ScannerFinding[];
  scores: ScanScores;
  summary: string;
};

export type InsertScanFindingRow = ScannerFinding & {
  scanId: number;
  wcagCriteria: string | null;
  element: string | null;
  codeSnippet: string | null;
  isFixed: false;
};

const SEVERITY_WEIGHT: Record<FindingSeverity, number> = {
  critical: 25,
  high: 12,
  medium: 5,
  low: 2,
  info: 0,
};

const INDUSTRY_RISK_MULTIPLIER: Record<string, number> = {
  healthcare: 1.3,
  fintech: 1.25,
  legal: 1.2,
  ecommerce: 1.1,
  saas: 1.05,
  other: 1,
};

const IMPLEMENTED_CHECKS = ["accessibility", "security", "privacy", "seo"];

export function resolveScanTypes(
  requested: string[] | undefined,
  context: Pick<WebsiteDocumentInput, "country" | "primaryConcerns">,
): string[] | null {
  const coverage = resolveCoverageProfile(context);
  const available = IMPLEMENTED_CHECKS.filter((type) =>
    type !== "privacy" || coverage.appliesGdpr || coverage.appliesEprivacy || coverage.appliesCcpa,
  );
  if (!requested || (requested.length === 1 && requested[0] === "full")) return available;
  if (!requested.length || requested.some((type) => !available.includes(type))) return null;
  return available.filter((type) => requested.includes(type));
}

export function analyzeWebsiteDocument(input: WebsiteDocumentInput): WebsiteScanAnalysis {
  if (input.status !== 200 || !input.html.trim()) throw new Error("No successful HTML page to analyze.");
  const scanTypes = resolveScanTypes(input.scanTypes, input);
  if (!scanTypes) throw new Error("No applicable checks for the requested scan types.");
  const finalUrl = input.finalUrl ?? input.url;
  const isHttps = finalUrl.toLowerCase().startsWith("https://");
  const coverage = resolveCoverageProfile({
    country: input.country,
    primaryConcerns: input.primaryConcerns,
  });
  const candidates: ScannerFinding[] = [];
  const evidence = collectWebsiteEvidence(input.html);

  if (!isHttps) {
    candidates.push({
      category: "security",
      severity: "high",
      title: "Page served over unencrypted HTTP",
      description: "The final page was retrieved without HTTPS.",
      recommendation: "Enable HTTPS and redirect HTTP requests to HTTPS.",
    });
  }

  if (!getHeader(input.headers, "content-security-policy")) {
    candidates.push({
      category: "security",
      severity: "medium",
      title: "Missing Content Security Policy header",
      description: "No Content-Security-Policy header was detected in the scanned response.",
      recommendation: "Add a restrictive Content-Security-Policy header and prefer nonce-based script execution for dynamic apps.",
      codeSnippet: "Content-Security-Policy: default-src 'self'; frame-ancestors 'none'",
    });
  }

  if (isHttps && !getHeader(input.headers, "strict-transport-security")) {
    candidates.push({
      category: "security",
      severity: "high",
      title: "Missing HTTP Strict Transport Security header",
      description: "The site is served over HTTPS but does not send Strict-Transport-Security.",
      recommendation: "Add Strict-Transport-Security with an appropriate max-age after confirming all subdomains support HTTPS.",
      codeSnippet: "Strict-Transport-Security: max-age=31536000; includeSubDomains",
    });
  }

  if (coverage.appliesGdpr && !evidence.hasPrivacyLink) {
    candidates.push({
      category: "privacy",
      severity: "high",
      title: "Privacy policy link not detected",
      description: "The scan did not detect a privacy policy or data protection link in the page HTML.",
      recommendation: "Publish a discoverable privacy policy link in the footer or primary navigation and keep it reachable from every public page.",
    });
  }

  if (coverage.appliesEprivacy && !evidence.hasCookieControls) {
    candidates.push({
      category: "privacy",
      severity: "high",
      title: "Cookie controls not detected",
      description: "The scan did not detect cookie settings, consent controls, or a cookie policy link.",
      recommendation: "Provide cookie controls before loading non-essential analytics or marketing technologies in regions where consent is required.",
    });
  }

  if (coverage.appliesCcpa && !evidence.hasOptOutLink) {
    candidates.push({
      category: "privacy",
      severity: "high",
      title: "Do Not Sell or Share link not detected",
      description: "The scan did not detect a California privacy opt-out link such as Do Not Sell or Share My Personal Information.",
      recommendation: "If CCPA/CPRA applies, add a clearly labeled opt-out link and support recognized opt-out preference signals.",
    });
  }

  if (!evidence.hasDescription) {
    candidates.push({
      category: "seo",
      severity: "medium",
      title: "Missing meta description",
      description: "The scanned HTML does not include a populated meta description.",
      recommendation: "Add a concise, unique meta description to the page head.",
    });
  }

  const imageWithoutAlt = evidence.imageWithoutAlt;
  if (imageWithoutAlt) {
    candidates.push({
      category: "accessibility",
      severity: "high",
      title: "Images missing alt attributes",
      description: "At least one image is missing an alt attribute, so assistive technologies may not receive equivalent content.",
      recommendation: "Add descriptive alt text to informative images and alt=\"\" for decorative images.",
      wcagCriteria: "WCAG 2.2 - 1.1.1 Non-text Content",
      evidence: imageWithoutAlt,
      element: imageWithoutAlt.samples[0].element,
    });
  }

  const unlabeledControl = evidence.unlabeledControl;
  if (unlabeledControl) {
    candidates.push({
      category: "accessibility",
      severity: "medium",
      title: "Form controls missing accessible labels",
      description: "At least one form control is missing a visible label or accessible name.",
      recommendation: "Associate controls with visible labels using for/id, wrapping label elements, or an accessible aria-label.",
      wcagCriteria: "WCAG 2.2 - 1.3.1 Info and Relationships",
      evidence: unlabeledControl,
      element: unlabeledControl.samples[0].element,
    });
  }

  const mixedScript = isHttps ? evidence.mixedScript : null;
  if (mixedScript) {
    candidates.push({
      category: "security",
      severity: "high",
      title: "Mixed-content script detected",
      description: "The scanned HTML references an HTTP script on an HTTPS page. Browsers may block the script.",
      recommendation: "Load all scripts over HTTPS and pin trusted third-party scripts where possible.",
      evidence: mixedScript,
      element: mixedScript.samples[0].element,
      codeSnippet: mixedScript.samples[0].element,
    });
  }

  const findings = candidates.filter((finding) => scanTypes.includes(finding.category));
  const scores = calculateScanScores(findings, input.industry);
  const frameworkLabel = scanTypes.map((type) => type === "seo" ? "SEO" : type).join(", ");

  return {
    finalUrl,
    coverage,
    frameworkLabel,
    findings,
    scores,
    summary: summarizeScan({
      url: finalUrl,
      findings,
      scores,
      frameworkLabel,
    }),
  };
}

export function calculateScanScores(findings: ScannerFinding[], industry = "other"): ScanScores {
  const criticalCount = findings.filter((finding) => finding.severity === "critical").length;
  const highCount = findings.filter((finding) => finding.severity === "high").length;
  const mediumCount = findings.filter((finding) => finding.severity === "medium").length;
  const lowCount = findings.filter((finding) => finding.severity === "low").length;
  const rawRisk = findings.reduce((total, finding) => total + SEVERITY_WEIGHT[finding.severity], 0);
  const multiplier = Object.hasOwn(INDUSTRY_RISK_MULTIPLIER, industry) ? INDUSTRY_RISK_MULTIPLIER[industry] : 1;
  const riskScore = Math.min(100, Math.max(0, Math.round(rawRisk * multiplier)));
  const complianceScore = Math.min(100, Math.max(0, 100 - riskScore));

  return {
    riskScore,
    complianceScore,
    criticalCount,
    highCount,
    mediumCount,
    lowCount,
  };
}

export function summarizeScan(input: {
  url: string;
  findings: ScannerFinding[];
  scores: ScanScores;
  frameworkLabel: string;
}): string {
  const page = new URL(input.url);
  return [
    `Static checks on one page at ${page.origin}${page.pathname} covered ${input.frameworkLabel}.`,
    `Found ${input.findings.length} findings: ${input.scores.criticalCount} critical, ${input.scores.highCount} high, ${input.scores.mediumCount} medium, ${input.scores.lowCount} low.`,
    `Heuristic risk score ${input.scores.riskScore}/100 and compliance score ${input.scores.complianceScore}/100. These scores cannot establish legal compliance.`,
  ].join(" ");
}

export function toInsertScanFindings(scanId: number, findings: ScannerFinding[]): InsertScanFindingRow[] {
  return findings.map((finding) => ({
    scanId,
    category: finding.category,
    severity: finding.severity,
    title: finding.title,
    description: finding.description,
    recommendation: finding.recommendation,
    wcagCriteria: finding.wcagCriteria ?? null,
    element: finding.element ?? null,
    ...(finding.evidence && { evidence: finding.evidence }),
    codeSnippet: finding.codeSnippet ?? null,
    isFixed: false,
  }));
}

function getHeader(headers: HeaderInput, name: string): string | undefined {
  if (typeof (headers as Headers).get === "function") {
    return (headers as Headers).get(name) ?? undefined;
  }

  const lowerName = name.toLowerCase();
  const entry = Object.entries(headers).find(([key]) => key.toLowerCase() === lowerName);
  const value = entry?.[1];

  return Array.isArray(value) ? value.join(", ") : value;
}
