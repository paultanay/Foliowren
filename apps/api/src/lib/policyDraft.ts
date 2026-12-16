import { GeneratePolicyBody } from "@business-shield/api-zod";

const fields = GeneratePolicyBody.shape;
export const policyInput = GeneratePolicyBody.extend({
  companyName: fields.companyName.trim().min(1).max(200).regex(/^[^\u0000-\u001f\u2028\u2029]+$/),
  websiteId: fields.websiteId.unwrap().unwrap().int().positive().max(2147483647).nullish(),
  additionalContext: fields.additionalContext.unwrap().trim().max(4000).regex(/^[^\0]*$/).optional(),
});

export const policyLabels = {
  privacy_policy: "Privacy Policy",
  cookie_policy: "Cookie Policy",
  accessibility_statement: "Accessibility Statement",
  terms_of_service: "Terms of Service",
};

const templates = {
  privacy_policy: `Information and purpose
When you [action], we collect [data categories] from [sources] to [specific purpose]. The basis for this use is [confirm for each purpose].

Sharing and transfers
We share [data] with [recipients] for [purpose]. [Describe any sale, advertising use or international transfer and the choices available.]

Retention and protection
We keep [records] for [period or criteria] and then [deletion or anonymization process]. We protect these records using [verified safeguards].

Your choices
[Describe applicable rights, request channels, identity checks and how to appeal or raise concerns.]`,

  cookie_policy: `Storage on your device
[Repeat for each cookie or similar technology verified on the site.]
[Name] is set by [provider] when [trigger]. It stores [data] for [duration] to [purpose].

Consent and controls
Before you make a choice, [describe what loads]. To change your choices or withdraw permission, [tested steps or link]. Turning off [category] affects [features].

Third parties
[Identify external providers, shared data and links to relevant notices.]`,

  accessibility_statement: `Scope and assessment
We assessed [pages and tasks] on [date] against [standard, version and level] using [methods and assistive technologies]. [Describe the results and untested areas.]

Known barriers
[Describe each verified barrier, whom it affects and any planned work.] To complete [task] another way, [tested alternative].

Getting help
To report a barrier or request an accessible format, [contact route]. Please include the page address and what you were trying to do. [Confirm response and escalation process.]`,

  terms_of_service: `Service and accounts
These terms cover [services] for [eligible users]. You accept them by [acceptance step]. [Describe account responsibilities, permitted use and restrictions.]

Payment and cancellation
[Explain pricing, billing cycle, renewal, refunds and how to cancel, if applicable.] Access may end when [conditions]. [Explain what happens to stored data.]

Content and ownership
[Identify rights holders, permissions for using the service and how submitted material may be used.]

Changes and disputes
We communicate changes by [method and notice period]. [Have counsel confirm applicable warranties, liability, governing law and dispute procedures.]`,
};

export function buildPolicyContent(
  data: ReturnType<typeof policyInput.parse>,
  org?: { industry: string; country: string },
) {
  const { type, companyName, websiteUrl, additionalContext } = data;
  const sections = [
    `${policyLabels[type]} — Draft for review`,
    "Replace bracketed text, verify every statement and obtain approval before publication.",
    `${companyName}\n${websiteUrl}\nEffective date [after approval]`,
    templates[type],
    "Contact\n[Verified contact details for this policy]",
  ];
  if (org) {
    sections.push(`[Confirm which rules apply to your industry (${org.industry}), location (${org.country}) and users.]`);
  }
  if (additionalContext) sections.push(`Review notes (remove before publication)\n${additionalContext}`);
  return sections.join("\n\n");
}
