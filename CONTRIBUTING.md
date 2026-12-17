# Contributing

Open an issue or discussion before substantial changes. Keep pull requests focused, follow existing patterns and add tests for behavior changes. Describe only behavior you can verify.

Follow the [local setup](README.md#local-demo), then run

```bash
pnpm run test
pnpm run typecheck
```

See [development checks](README.md#development-checks) for database tests, browser tests and API client generation.

## Scanner and compliance changes

When changing check semantics, titles or scoring, update the scanner version so comparisons use matching rules.

For changes to compliance guidance, include the jurisdiction or framework, source URL, effective date if known, applicability criteria and confidence level. Explain which checks run automatically and which require human review. Leave legal interpretation to qualified reviewers.
