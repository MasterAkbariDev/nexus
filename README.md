# Nexus

Nexus is a bilingual CRM demo. Open the workspace to manage customers and notes, draft and fulfill orders, move sales opportunities through the pipeline, or export order reports.

Each visitor starts with a sample dataset. Changes, language, and theme are stored in PostgreSQL for seven days and tied to that browser. The interface supports English and Persian, including right-to-left layout.

## Local development

Use Node.js 24, pnpm, and PostgreSQL 17. The included Docker Compose file starts PostgreSQL on port 5433.

```sh
corepack enable
pnpm install --frozen-lockfile
docker compose up -d
cp .env.example .env
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Paste the generated value into `AUTH_SECRET` in `.env`, then run the following.

```sh
pnpm db:migrate
pnpm db:generate
pnpm dev
```

Open [Nexus on localhost](http://localhost:3000). To run the full suite against a disposable database, set `NEXUS_SEED_PASSWORD`, run `pnpm db:seed` and `pnpm exec playwright install chromium`, then run `pnpm verify`.

## Stack

Next.js App Router, TypeScript, Prisma, and PostgreSQL. Vitest covers business rules and database integration. Playwright covers the guest and private workflows and mobile navigation.
