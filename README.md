# Foliowren

Foliowren checks one public page for accessibility, security, privacy and search issues. Compare scans after a change, export the differences as JSON or print a report.

![Sample page scan and proposed fixes](docs/release-demo.png)

## Local demo

Use Node.js 24 and pnpm 12.6.0. From the repository root, run

```bash
npm install --global pnpm@12.6.0
pnpm install --frozen-lockfile
pnpm --filter @business-shield/web run dev
```

Open [the demo](http://127.0.0.1:18410/demo), select **Describe the product image**, then click **Remove jacket alt text**. The count returns to four, but a different image now needs attention.

The browser analyzes sample HTML and headers without an account, database or live scan. To use it offline, run `pnpm run demo:offline` and open `apps/web/dist/Foliowren-demo.html`.

## Workspace with Docker Compose

1. Copy `.env.example` to `.env` and set a unique URL-safe `POSTGRES_PASSWORD`. To change host ports, set `SHIELD_API_PORT`, `SHIELD_DB_PORT` or `SHIELD_WEB_PORT`.
2. For sign-in, set `CLERK_SECRET_KEY` and `VITE_CLERK_PUBLISHABLE_KEY` from the same Clerk application. Rebuild the web image when the publishable key changes. Leave both blank for the demo.
3. For a new database, run `docker compose up --build -d`. Compose runs migrations before starting the API. For existing data, read [Database upgrades](#database-upgrades) first.
4. Open [the app](http://127.0.0.1:3000) or check [API health](http://127.0.0.1:3000/api/healthz). Run `docker compose down` to stop services and keep the database volume.

Only scan pages you have permission to check. Review active sites and schedules before setting `SCAN_WORKER_ENABLED=true`. The worker can start overdue checks immediately. Alerts appear in the app.

Keep secrets and personal data out of saved URLs. Deleting a website removes its scans, findings and schedule. Reports, policy drafts, alerts and audit logs can retain identifying text.

## Reading results

The scanner checks the HTML response and selected headers. Fetches allow up to five redirects, 15 seconds and 1 MiB of uncompressed HTML. Review JavaScript behavior, keyboard interaction, consent and other pages separately. The scanner can flag a missing `alt` attribute. A person needs to judge the wording.

Only full scans update portfolio scores. Lower risk scores and higher check scores are preferable. Marking a finding fixed records your decision. To verify a change, scan again with the same target, rules, categories and scanner version. Scores and reports cannot establish compliance. Review policy drafts before publication.

For missing image alt attributes, unlabeled form controls and insecure script sources, each rule counts once toward the score. Scans show the total number of affected elements and save up to 25 examples per rule. Comparisons use unique source paths or form names and flag partial or ambiguous evidence for review. Download JSON for automation or save a printable HTML report for your team.

## Database upgrades

For a new PostgreSQL 16 database outside Compose, set `DATABASE_URL` and run `pnpm --filter @business-shield/db run migrate`.

For databases created by schema push or standalone SQL, **back up and rehearse on a restored copy first**. Compare tables, constraints, defaults and migration history with the [baseline](packages/db/drizzle/0000_baseline.sql). Applying the baseline to existing tables can fail. To migrate through a fresh database, run migrations there, pause writes, import data with explicit columns and reset sequences. Compare row counts and sample records by owner before switching. Keep the old database until reconciliation is complete.

The [evidence migration](packages/db/drizzle/0001_evidence.sql) adds nullable columns and indexes. The [element evidence migration](packages/db/drizzle/0002_element_evidence.sql) adds a nullable JSONB column. Older scans remain readable. Run two scans with scanner version 2 to compare individual elements.

Plan index creation around table size and write traffic. Keep the columns if rolling back the app. Stop writers and scheduled scans before a restore. Avoid forced schema pushes on existing data.

## Development checks

```bash
pnpm run test
pnpm run build
pnpm exec playwright install --with-deps chromium
pnpm run test:browser
pnpm run demo:offline
node scripts/smoke.cjs --offline
```

Database tests skip unless `TEST_DATABASE_URL` points to a dedicated test database. Migrate it first with `DATABASE_URL="$TEST_DATABASE_URL" pnpm --filter @business-shield/db run migrate`. Tests create and delete fixture records and temporary schemas.

Build without Clerk keys for the browser suite. It tests the public demo and simulates workspace sign-in and API responses. [CI](.github/workflows/verify.yml) also checks the compiled API against PostgreSQL.

After editing the [OpenAPI contract](packages/api-spec/openapi.yaml), run `pnpm --filter @business-shield/api-spec run codegen` to update the React Query client and Zod schemas.

[License](LICENSE) · [Security reporting](SECURITY.md) · [Contributing](CONTRIBUTING.md)
