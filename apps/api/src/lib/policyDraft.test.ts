import { expect, it } from "vitest";
import { buildPolicyContent, policyInput } from "./policyDraft";

const input = {
  type: "privacy_policy" as const,
  companyName: "Acme",
  websiteUrl: "https://example.com/",
};

it.each([
  { companyName: "   " },
  { companyName: "Acme\nNew heading" },
  { companyName: "x".repeat(201) },
  { websiteId: 0 },
  { websiteId: 1.5 },
  { websiteId: 2 ** 31 },
  { additionalContext: "bad\0notes" },
  { additionalContext: "x".repeat(4001) },
])("rejects invalid draft fields", (fields) => {
  expect(policyInput.safeParse({ ...input, ...fields }).success).toBe(false);
});

it("keeps review notes separate from suggested wording", () => {
  const data = policyInput.parse({ ...input, companyName: " Acme ", additionalContext: " Check records " });
  expect(data.companyName).toBe("Acme");
  expect(buildPolicyContent(data)).toMatch(/review notes.*\n+Check records$/i);
});

it.each([
  ["privacy_policy", "healthcare", /signed Business Associate Agreement|we do not sell/i],
  ["privacy_policy", "fintech", /complies with PCI|We do not store full payment/i],
  ["cookie_policy", "other", /our cookie preference center|Google Analytics/i],
  ["accessibility_statement", "other", /tested with NVDA|Partially conformant/i],
  ["terms_of_service", "other", /all content.*owned by|without warranties/i],
] as const)("uses placeholders for unverified %s claims in %s", (type, industry, claims) => {
  const draft = buildPolicyContent({ ...input, type }, { industry, country: "DE" });
  expect(draft).not.toMatch(claims);
  expect(draft).not.toContain("@example.com");
  expect(draft).toMatch(/draft/i);
  expect(draft).toContain(input.companyName);
  expect(draft).toContain(input.websiteUrl);
  expect(draft).toMatch(/\[.+?\]/);
});
