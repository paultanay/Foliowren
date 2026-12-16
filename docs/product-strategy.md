# BusinessShield product decision memo

16 December 2026 • Desk research and a proposed 90-day test

## Decision

Start with a web agency's technical lead who maintains 10–50 client sites on recurring contracts. After a release, they need to tell an account manager what broke, what changed after a fix, and what still needs a person to check. The agency owner controls the budget. A developer runs the checks. A client receiving the summary may never sign in.

**Test whether a short, reproducible record of a website fix saves enough handoff time to earn a recurring fee.** Give a developer a way to inspect the rule, reproduce the observation, and explain the limits of the result in language a client can use. Keep the checks available under the project's MIT license. Sell the convenience of maintaining that record across releases only if buyers return for it.

This is a proposed first customer and buying trigger. No customer interviews, market share, payment data or measured time savings underpin this memo.

## What makes this worth testing

The [2026 WebAIM Million](https://webaim.org/projects/million/) found missing alternative text on 53.1% of the home pages it evaluated and missing input labels on 51%. That study used WAVE on a particular sample. These rates establish that concrete problems recur across the web. They say little about this scanner's accuracy or an agency's willingness to pay. Low contrast, the most common issue in the study, is outside our current HTML checks.

The likely alternative is a developer pasting results from several tools into a ticket and an account manager rewriting the ticket for a client. Ask to see that handoff before building a client portal. If it takes five minutes and nobody asks for proof, the business case may disappear.

### Alternatives buyers can choose today

These are first-party product descriptions and listed prices observed on the memo date. Features and pricing vary by plan. We have not tested these vendors or inferred missing features from their marketing.

| Buyer choice | What the vendor documents | Implication for BusinessShield |
| --- | --- | --- |
| [Sitejar](https://sitejar.app/) and [plans](https://sitejar.app/pricing) | Checks across six areas. Pro includes scan comparison and ticket integrations at $29/month for five sites. Business includes evidence export at $79/month for 20 sites. | Closest substitute. A cross-category score, a comparison screen and a PDF already have direct competition. Ask customers to compare the usefulness of a specific finding. |
| [Oh Dear agency monitoring](https://ohdear.app/for/web-agencies) and [prices](https://ohdear.app/pricing) | Client grouping, branded reports, uptime, certificates and Lighthouse. The Agency tier lists €149/month for 50 sites before VAT. | Agencies can already purchase a report for the retainer. Test whether a fix record is useful inside that report. |
| [Conforma](https://conformahq.com/pricing) | Its €19/month agency offer covers 50 sites with accessibility rescans, regression alerts and branded reporting. | Even inexpensive products cover repeated accessibility checks. Competing on scanning volume would be difficult. |
| [Silktide Inspector](https://docs.silktide.com/en-GB/governance/inspector/decisions-and-tasks) and [module history](https://help.silktide.com/en/articles/8012055-module-overview-screen) | Review decisions and tasks sit alongside historical website measurements. | Treat the user's decision to close a task and a new observation of the page as separate facts. |
| [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci/blob/main/docs/configuration.md), [Pa11y](https://pa11y.org/) and [MDN HTTP Observatory](https://developer.mozilla.org/en-US/observatory) | Teams can combine build assertions, daily accessibility checks and detailed HTTP header analysis. | Compare against these tools plus a ticket template. A team already happy with that setup has little reason to switch. |
| [Cookiebot](https://support.cookiebot.com/hc/en-us/articles/5007079527580-Understanding-the-scan-report) | Its monthly domain scan reports on cookies and potential issues before consent. | Our privacy link check cannot tell a customer when a tracker ran. Refer that question to a consent specialist. |
| [Vanta's Jamf integration](https://help.vanta.com/en/articles/11345770-connecting-vanta-jamf-pro) | Evidence collection extends to configuration and inventory for managed devices. | An enterprise controls audit requires evidence far beyond a public website. Avoid selling that outcome. |

The possible advantage is an inspectable rule and a small, portable record that the agency can reproduce in its own environment, even if it stops paying. That is a hypothesis, and a competitor could copy the format. Long-term value would come from a well-tested library of real regressions contributed with permission and the agency's history of reviewed exceptions. Keep that history exportable.

## What we can demonstrate

At baseline commit `d692986`, the [scanner](../apps/api/src/lib/websiteScanner.ts) examines a response's headers and HTML. The [coverage profile](../apps/api/src/lib/complianceCoverage.ts) selects privacy heuristics based on country and stated concerns. The [scan routes](../apps/api/src/routes/scans.ts) store findings, recommendations and a manual fix flag. A weighted score depends on severity and industry. It cannot quantify legal compliance.

The public demo uses sample data. In a configured workspace the unit of evidence is a fetched URL. JavaScript may change what visitors see. A link can exist while its destination is broken. A present alt attribute can contain useless text. Confirm that distinction in every handoff. Keep the [roadmap](../ROADMAP.md) separate from sales promises about coverage, scheduling, hosting or audit readiness.

### Example of the proposed record

> **Product page, after the catalog release.** The first response contained an image without an alt attribute. The next response contained an alt attribute for that image. A reviewer still needs to confirm that the wording describes the product. Other pages were outside this check.

The record should include the redacted page identifier, timestamps, rule and version, comparable observations, reviewer and remaining questions. Avoid sending raw HTML or URL parameters to a client. In a pilot, an operator can prepare this manually and show a draft to the agency before it leaves their workspace.

```text
Owner-approved URL -> successful capture -> review finding -> change page
                           |                                     |
                       incomplete                         repeat same check
                           |                                     |
                      show reason           comparable result? --+-- no -> needs review
                      keep baseline                 |
                                                   yes -> still detected / no longer detected
                                                            |
                                                   reviewer approves summary
```

Use the same page, coverage settings and rule version for comparisons. If a rule only returns the first matching element, report only what was observed. A different first match does not establish that the previous image was fixed. A failed fetch, an unexpected redirect, or a missing baseline must never produce a success claim.

## Learn before expanding

| Window | Experiment | Decision rule set before the test |
| --- | --- | --- |
| Days 1–14 | Recruit 12 agency leads through opt-in professional groups and referrals. Include teams with a paid monitor and teams with scripts. Interview four in-house SaaS release leads as a counterexample. | Continue with agencies if at least six show a recent handoff involving repeated work and four agree to try the next release. Otherwise investigate the in-house workflow before adding features. |
| Days 15–45 | For five consenting agencies, observe two releases each. Compare their normal handoff with the example record on similar tasks. Alternate which method goes first. Include an unchanged page and a failed fetch. | Seek at least three teams that reuse the record without a reminder and a median reduction of 15 minutes per handoff. Stop immediately on a false closure or cross-client disclosure and investigate before resuming. |
| Days 46–90 | Offer the same assisted pilot to each qualified buyer, including the price and scope in writing. Ask the budget owner to approve an actual invoice and then renew. | Expand only after three paying pilots and two second-month renewals. Record objections and report raw denominators. Small cohorts guide product choices, they do not establish market size. |

Start each interview with the last site change. “Who asked what changed? Show me what you sent, with client details removed. How did you know the fix held? What did the recipient question? Who paid for the tools, and what did you stop using?” Only then show the demo. Ask the recipient to explain what remains unverified. Collect no client files without permission.

### Price and distribution hypotheses

- Keep self-managed checks available. Test **$49 per month for up to ten sites** for an assisted pilot with two reviewed handoffs per month. This is an experiment, with no public price or hosting commitment. Record staff time separately from infrastructure cost.
- At an assumed $60/hour loaded labor cost, a buyer must save 49 minutes a month to break even. Two handoffs saving only 15 minutes each would **fail** that price test. Check whether reuse across additional releases creates enough value, or narrow the service and retest pricing.
- At $49/month, 100 retained accounts would generate $58,800 in annualized revenue before costs. That is a scenario, not a market estimate. At a target 70% gross margin, delivery costs must stay below $14.70 per account each month. At the same hourly cost even 15 minutes of our own manual support exceeds that budget. Measure this before automating.
- Offer a sample ticket and the interactive demo through agency maintainers and open-source documentation. Track introductions, qualified calls, pilots, renewals and staff hours per channel. Avoid paid acquisition until repeat use and delivery economics are visible.

### What would change the decision

If clients never read the record but developers repeatedly use it during releases, test a build artifact against Lighthouse CI with the in-house cohort. If agencies value only scheduled monitoring, benchmark the existing agency tools before funding a scheduler. If buyers want a legal opinion or enterprise certification, decline that positioning. If a ticket template performs as well as a hosted service, publish the template and keep the project developer-focused.

## Measurement and release criteria

The primary measure is **paying agencies that used a reviewed record on two distinct releases within 30 days**, divided by paying agencies with a full 30-day window. Report the numerator, denominator and how many had fewer than two releases. Exclude demo activity. Separately track first successful scan, time to first reviewed finding, comparable rescans, incomplete runs, disputed findings, mistaken closures, monthly support minutes and renewals. Start with a consented pilot log containing pseudonymous IDs and timestamps. Do not send page content to analytics.

Before enabling external client sharing, test isolation between two clients, deletion, redaction and revocation. Test the empty state, a repeated click, refresh mid-run, an unavailable page, a changed ruleset, a persistent finding and a resolved one. Preserve the last valid run on error. Give the pilot owner a weekly review of failed scans and disputes. On inaccurate or exposed evidence, suspend sharing, revoke affected access, identify impacted records, correct them with the agency and replay the regression test before reopening.

If the pilot succeeds, spend the next six months on repeatable comparisons and an export a developer can reproduce. Within a year, aim for a client to open one record and understand the change, the evidence and its limits without a meeting. Defer jurisdiction packs, automated policy publication, a marketplace and a full client portal until buyer behavior justifies each investment.
