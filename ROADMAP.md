# BusinessShield roadmap

The immediate decision is whether agency developers and their clients reuse a release comparison. The [research memo](docs/product-strategy.md) sets out the competing products, pilot price, interview questions and stopping criteria.

## Before a hosted pilot

- Run the [release checklist](docs/release-review.md) against a private staging environment. Include real Clerk session transitions and two independent accounts.
- Require proof of control or authorization for scheduled targets. Add per-account quotas, scoped API keys, outbound network isolation, job monitoring and an emergency stop.
- Give owners a clear retention policy, an export and a deletion process that includes saved snapshots and backups. Verify restoration from a backup.
- Record which page signals a client disputes. Test changes on a labeled set of pages before adding rules. Measure false closures as well as findings.

## Pilot with willing agencies

1. Observe a release handoff and time the existing process. Test the sample with developers and the person receiving their report.
2. Run two releases per consenting team. Track voluntary repeat use, handoff time, missing evidence and support effort. Stop on a mistaken closure or a disclosure to the wrong client.
3. Test the proposed paid pilot only after repeat use. Compare renewals and delivery cost with the thresholds in the research memo.

## Expand when justified

| Observed need | Candidate investment | Acceptance test |
| --- | --- | --- |
| Developers repeatedly add results to release tickets | Stable check identifiers, per-element evidence and build artifacts | A developer can reproduce a disputed finding and distinguish a moved element from a fix. |
| Clients want to review results directly | Organization roles and revocable client links | A reviewer can access a single approved record and loses access immediately on revocation. |
| Teams miss scheduled changes | Delivery preferences and retryable notifications | Delivery failures are visible, retryable and do not create duplicate alerts. |
| Customers need rendered-page checks | Isolated browser execution and manual review tasks | A labeled test set shows which extra issues are caught and which still require review. |

Defer certification claims, a marketplace and jurisdiction-wide coverage until competent reviewers, maintained sources and customer demand are in place.
