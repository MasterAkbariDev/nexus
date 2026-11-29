# Nexus

Nexus is a bilingual CRM for sales and operations. It follows work from a customer conversation to a sales opportunity, then into order fulfillment and revenue reporting. The sample workspace models a small company that helps field-service teams manage dispatch and crew onboarding.

[Open the live demo](https://nexus-rho-silk.vercel.app/) · [Run it locally](#local-development) · [Architecture](#architecture)

## Try the sales workflow

1. Open the live demo in a private browser window. A fresh guest workspace opens without a sign-in form.
2. On **Overview**, choose **7 days** or **90 days** to see the revenue report change. Select **Open pipeline**.
3. In **Proposal**, open **Move** on **Crestview dispatch rollout**, then choose **Won**. The card moves, and its $18,400 shifts from open pipeline to closed won.
4. Open **Deal activity** to see the recorded stage change. On a phone, use the stage selector above the cards. The globe switches to Persian and right-to-left layout.

The dataset is fictional. Use a new private window for a fresh example. A returning browser keeps its workspace, settings, and edits for seven days.

## Architecture

Next.js App Router renders the workspace and reads PostgreSQL through Prisma. The pipeline board uses a small React client component for stage selection, submission state, and keyboard focus. It uses standard forms to invoke the same server action as the opportunity detail page.

| Concern           | Implementation                                                                                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guest isolation   | A signed, expiring HTTP-only cookie identifies an isolated workspace. Reads and writes include its workspace ID. Public deployment uses a separate database with synthetic records. |
| Stage transitions | The domain service validates the allowed next stage and updates by workspace, record ID, current stage, and version. A stale write gets a conflict response.                        |
| Audit history     | The stage update, guest write quota, and activity event commit in one transaction. The refreshed UI reads the resulting totals and cards from PostgreSQL.                           |
| Pipeline reads    | A grouped query calculates stage totals. Board reads take the totals and paged cards from one repeatable-read transaction. Overview requests the totals without loading the cards.  |
| Monetary values   | Integer USD cents are used for storage, aggregation, and totals. Revenue is recognized when an order is fulfilled.                                                                  |
| Localization      | English and Persian copy share the same routes. The document direction, responsive layout, theme, and formatting follow saved preferences.                                          |

Start in `src/app/(workspace)/pipeline` for the page, `src/features/operations/pipeline-board.tsx` for the board, and `src/features/operations/deals.ts` for the database reads and state transitions. Prisma schema and migrations are in `prisma/`.

## Local development

Use Node.js 24.16 or later in the 24.x series, Corepack, and PostgreSQL 17. The provided Docker Compose service listens on port 5433.

```sh
corepack enable
pnpm install --frozen-lockfile
docker compose up -d --wait
cp .env.example .env
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

On PowerShell, use `Copy-Item .env.example .env`. Paste the generated secret into `AUTH_SECRET` and set `DATABASE_URL` if using your own PostgreSQL instance.

```sh
pnpm db:migrate
pnpm db:generate
pnpm dev
```

Open [localhost:3000](http://localhost:3000/). Guest data is created on the first visit. Optional private mode uses `NEXUS_PRIVATE_MODE=1` and the seeded accounts. Set a local `NEXUS_SEED_PASSWORD` of at least 12 characters and run `pnpm db:seed` before signing in with `admin@example.test`.

## Verification

Run the full suite against a disposable PostgreSQL database with the migrations applied. Set `NEXUS_SEED_PASSWORD` in `.env`, then run the commands below.

```sh
pnpm db:generate
pnpm db:seed
pnpm exec playwright install chromium
pnpm verify
```

The suite runs lint, TypeScript, unit tests, a production build, PostgreSQL integration tests, and Playwright. The browser scenarios cover guest isolation, saved preferences, the board move and audit trail, narrow English and Persian layouts, and private account workflows.

## Deployment

The public demo uses Vercel and a dedicated Neon PostgreSQL database. Set `DATABASE_URL` and `AUTH_SECRET` for a new deployment. Prisma migrations prefer `DIRECT_URL` or Neon's `DATABASE_URL_UNPOOLED` when provided. The Vercel build generates Prisma Client, applies migrations, and builds the app. Use a separate database for preview environments.
