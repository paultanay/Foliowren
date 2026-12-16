# BusinessShield release review

16 December 2026 · Engineering and product review

## Decision

Use this build for a local evaluation and a controlled staging rehearsal. Hold a paid hosted launch until the operating checks below pass. Keep the BusinessShield name during validation so the first test measures whether a release record is useful. The [product memo](product-strategy.md) compares existing alternatives, sets a price experiment and defines when to stop.

The clearest customer problem is demonstrating what changed after a website fix. Screening one page cannot underwrite a legal guarantee. The product needs evidence of repeat use, fewer support minutes and renewals before a revenue forecast is credible.

## Defects and verification

| User impact | Change | Reproduction or test |
| --- | --- | --- |
| A partial run could replace a full portfolio score. Zero scores and empty dates could mislead readers. | Record whether every applicable category ran. Select the latest complete result per website and preserve UTC gaps. | [Portfolio tests](../apps/api/src/routes/dashboard.test.ts) with multiple owners, incomplete checks and zero scores |
| A changed destination or rule set could appear to resolve an issue. | Require matching target and configuration fingerprints, rule version and categories. Export document fingerprints with the comparison. | [Scan persistence](../apps/api/src/lib/websiteScanJob.test.ts) and [browser comparison](../scripts/workspace-smoke.cjs) |
| Incomplete work could leave stale jobs or partially written results. | Reserve under a website lock, recover abandoned work, and commit evidence, scores and the completion alert together. | [Worker tests](../apps/api/src/lib/scanWorker.test.ts) with concurrent database sessions and [rollback tests](../apps/api/src/lib/websiteScanJob.test.ts) |
| An API key could manage credentials. A deletion could leave scan data behind. | Restrict key management to sessions. Check ownership and remove operational records together. | [HTTP integration tests](../apps/api/src/app.test.ts) and [compiled API check](../packages/db/scripts/check-api.mjs) |
| The documented reporting endpoint returned 404. Drafts and exports could be mistaken for verified judgments. | Serve both route forms, require completed evidence, mark drafts, escape HTML and label check scores. | [Document checks](../scripts/documents-smoke.cjs) and [export tests](../apps/web/src/lib/downloadDocument.test.ts) |
| Onboarding discarded preferences. Long addresses overflowed phone layouts. | Preserve the profile and prefill the first site for explicit confirmation. Wrap long addresses. | [First site](../scripts/onboarding-smoke.cjs), [documents](../scripts/documents-smoke.cjs) and [schedules](../scripts/workspace-smoke.cjs) |
| Account screens implied invitations, subscriptions or integrations that were unavailable. | Limit contact actions to a private roster, show measured usage and use in-app alerts. | [Portfolio and key checks](../scripts/portfolio-smoke.cjs) and route tests |

## Operational limits

- Only authorize sites the operator controls or has permission to check. Public HTTP and HTTPS page retrieval has a 15-second deadline, a 1 MiB response limit and at most five redirects. Each request validates the destination. The worker is opt-in. Running checks execute in an API process, so a restart can interrupt work. Stale running records are failed after two minutes on a subsequent check or worker sweep.
- A score is a weighted heuristic. Comparisons group checks by category and title. Bump the scanner version when check semantics, titles or scoring change. Older records use their stored category list to estimate portfolio coverage and cannot establish a comparison baseline. Hashes identify inputs, but they cannot reconstruct the original response or prove who produced it.
- Deleting a website removes scans, findings and schedules. Reports, policy drafts, alerts and audit history can still contain identifying text. A website deletion is insufficient for account erasure. Keep query secrets and personal data out of stored URLs.
- API keys currently carry broad owner access except for credential administration. Audit writes are best effort after successful responses. Monitoring requests can remain pending when a worker is off. A healthy HTTP process alone says nothing about worker progress.
- The database tests use isolated fixtures. Browser workspace tests replace the identity provider and API in Chromium. The compiled API test uses a temporary key against local PostgreSQL. These exercises leave real sign-in, live website behavior, traffic capacity and long-running schedules unverified.

## Database upgrades

For an empty PostgreSQL database, run `pnpm --filter @business-shield/db run migrate` with `DATABASE_URL` set or use Compose. The migration service must exit successfully before the API starts. Repeating the command should leave the migration journal unchanged.

For a database created with schema push or standalone SQL, **back up and rehearse on a restored copy first**. Compare tables, constraints, defaults and migration history with [the baseline](../packages/db/drizzle/0000_baseline.sql). Running the baseline against existing tables can fail. A conservative migration path is to initialize a new database through Drizzle, import reviewed application data with explicit columns, reset sequences and compare counts and sample records by owner. Rehearse cutover with writes paused. Keep the previous database intact until reconciliation completes.

The [evidence migration](../packages/db/drizzle/0001_evidence.sql) adds nullable fields and indexes. Plan index creation around table size and write traffic. Retain the added columns when rolling back application code. Disable schedules and stop writers before a database restore. Never use a forced schema push to resolve drift on customer data.

## Staging gates

- [ ] Use two real Clerk test accounts. Check signup, renewal, logout, account switching, stale tabs, revocation and separation of both owners' website and report records.
- [ ] Use a controlled public fixture page. Verify the same page before and after a known edit, a changed redirect, a failed response, a paused site and a worker restart. Measure queue age and failure rate under expected concurrency.
- [ ] Require domain authorization, per-account usage limits and restricted outbound connectivity before offering hosted scanning. Review key scope, rotation, log retention and deletion requests. Arrange an independent security review.
- [ ] Restore a backup, reconcile record counts, exercise rollback and confirm service health without contacting customer sites.
- [ ] Review sample reports with an agency developer and client. Record disputed results and time saved. Validate policy text with a qualified reviewer before publication.
