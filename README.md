# BusinessShield

BusinessShield helps web teams answer a client’s question after a release. **What changed on this page, and what still needs a person to check?**

Run a static page check, review findings, and compare a second scan after a fix. Download a JSON comparison or share a printable report. The browser demo runs the same analysis on a fictional shop using sample HTML and headers.

![The sample release after fixing the image description and adding a privacy link](docs/release-demo.png)

## Try the demo

Use Node.js 24 and pnpm 12.6.0. From the project root run

```bash
npm install --global pnpm@12.6.0
pnpm install --frozen-lockfile
pnpm --filter @business-shield/web run dev
```

Open [the local demo](http://127.0.0.1:18410/demo). Try the four fixes, inspect the response and download the comparison. The demo requires no account, database or external scan.

### Show it offline

Run `pnpm run demo:offline` after installing dependencies. Open `apps/web/dist/BusinessShield-demo.html` directly in a browser. The single file includes the landing page, sample analyzer, artwork and export controls. It contains no workspace or customer records. To verify it with Chromium disconnected from the network, install Playwright’s browser as described below and run `node scripts/smoke.cjs --offline`.

For a two-minute walkthrough, start with four findings. Toggle the image description and privacy link. Inspect the updated sample HTML, download the JSON and explain why a person still needs to judge the quality of the alternative text.

## Run the workspace with Docker Compose

1. Copy `.env.example` to `.env`. Choose a unique URL-safe database password before creating a volume. Adjust `SHIELD_API_PORT`, `SHIELD_DB_PORT` or `SHIELD_WEB_PORT` if a host port is taken.
2. For account features, supply keys from the same Clerk application in `CLERK_SECRET_KEY` and `VITE_CLERK_PUBLISHABLE_KEY`. Only the publishable key goes into the web build. Rebuild when it changes. With blank keys, the public demo remains available.
3. For an empty database, run `docker compose up --build -d`. Compose waits for PostgreSQL and runs migrations before starting the API. For an existing schema, read the [upgrade notes](docs/release-review.md#database-upgrades) first.
4. Open [the local app](http://127.0.0.1:3000) and check [API liveness](http://127.0.0.1:3000/api/healthz). Stop with `docker compose down` to keep the database volume.

Only add public pages you have permission to check. A saved schedule requires an active website and a running worker. Review existing schedules before setting `SCAN_WORKER_ENABLED=true`. Enabling it can immediately start checks for previously saved sites. Notifications stay in the app.

## What a result means

- A scan checks a single HTML response and selected headers. JavaScript, authenticated pages, keyboard interactions, consent behavior and site-wide coverage require separate review.
- A full scan runs the applicable accessibility, security, privacy and search checks. A partial scan leaves the portfolio score unchanged. Lower risk scores and higher check scores are favorable. These are heuristics.
- Marking a finding fixed records a human decision. Comparable scans use the same target, effective rules, categories and scanner version. A missing signal may also reflect a page change. Check the result before declaring the fix complete.
- Policy exports are drafts. A report cannot establish legal compliance or accessibility conformance. The roster stores contacts. Adding one grants no access and sends no email. Usage is informational and there is no payment processor.

## Verify changes

Use a dedicated empty PostgreSQL 16 database. Some integration tests create and delete fixture records and temporary schemas. Without `TEST_DATABASE_URL` the database tests are skipped.

```bash
export TEST_DATABASE_URL=postgres://shield:test@127.0.0.1:5432/shield_ci
export DATABASE_URL="$TEST_DATABASE_URL"
pnpm --filter @business-shield/db run migrate
pnpm --filter @business-shield/api-spec run codegen
pnpm run test
pnpm run build
pnpm exec playwright install --with-deps chromium
pnpm run test:browser
```

The browser suite expects a keyless web build. It exercises the production demo and uses a local Vite server with simulated Clerk identity and API responses for account journeys. [CI](.github/workflows/verify.yml) also starts the compiled API with a disposable PostgreSQL database and verifies temporary developer-key access over HTTP.

## Project guide

| Area | Source |
| --- | --- |
| Public demo and workspace | [React app](apps/web/src) |
| API, worker and page analysis | [Express app](apps/api/src) |
| Contract and generated clients | [OpenAPI](packages/api-spec/openapi.yaml), [React Query](packages/api-client-react), [Zod](packages/api-zod) |
| Storage | [Drizzle schema](packages/db/src/schema) and [migrations](packages/db/drizzle) |
| Product and engineering decisions | [Market research](docs/product-strategy.md), [release review](docs/release-review.md), [roadmap](ROADMAP.md) |

[MIT license](LICENSE) · [Security reporting](SECURITY.md) · [Contributing](CONTRIBUTING.md)
