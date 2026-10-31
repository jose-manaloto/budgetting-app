# Environments

This app uses explicit env files for database commands so local and production migrations do not accidentally target the same database.

## Local Docker

Local development uses `.env.local`, which is gitignored. It should point at the Docker Postgres service:

```bash
npm run db:up
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

`npm run prisma:migrate` and `npm run prisma:seed` are aliases for the local scripts.

## Production

Production values live in Vercel environment variables. The repository's `vercel.json` selects `npm run vercel-build`, which builds the app, runs pending migrations for production, and fails the deployment if migrations fail. Local `npm run build` does not migrate a database.

### GitHub → Vercel → Neon

1. In Vercel, keep the GitHub repository connected and select your production Git branch. Ensure system environment variables are exposed to builds so `VERCEL_ENV` identifies production or preview; an absent or unknown value fails the migration gate. No separate GitHub migration workflow is needed for this flow.
2. In the Vercel **Production** environment, set the Neon connection strings for the same branch and database:

   | Variable | Connection |
   | --- | --- |
   | `DATABASE_URL` | Pooled URL, with `-pooler` in the hostname, for the app. |
   | `DATABASE_URL_UNPOOLED` | Direct URL, without `-pooler`, for Prisma migrations. |

   The Neon integration may populate these automatically. If it uses a custom variable prefix, map the values to the names this project reads. The migration script refuses missing URLs, a pooled migration URL, or a branch/database/schema mismatch.
3. Commit generated migration folders under `prisma/migrations` along with `prisma/schema.prisma`. Push or merge to the production branch.
4. Vercel installs dependencies, runs `prisma generate` and `next build`, then applies committed migrations with `prisma migrate deploy`. The new app is published after the build command succeeds. Check the build logs for the migration result.

`prisma migrate deploy` applies pending migrations without generating new ones, resetting data, or seeding users. Repeated deployments with no pending migrations leave the schema unchanged. Prisma CLI reads `DATABASE_URL_UNPOOLED` when present, with `DATABASE_URL` as the fallback for local Docker.

The existing deployment remains live while migrations run. Keep schema changes compatible with it; deploy additive changes before removing or renaming old fields in a later release. A failed deployment does not automatically undo a migration that already succeeded.

This setup follows [Prisma's Vercel deployment guidance](https://www.prisma.io/docs/orm/v7/prisma-client/deployment/serverless/deploy-to-vercel) and [Neon's pooled/direct connection guidance](https://neon.com/docs/guides/prisma). Running migrations after `next build` avoids changing the database when application compilation fails. Pages that query new tables during the build would require revisiting this order; this app's budget pages query at request time.

### Preview deployments

Automatic preview migrations are **disabled by default**, including when preview and production currently share a database connection. For isolated preview databases:

1. Enable automated preview branching in the [Neon/Vercel integration](https://neon.com/docs/guides/vercel-managed-integration). Ensure each preview receives its own branch's pooled and direct URLs.
2. Set `MIGRATE_PREVIEW_DATABASE="true"` in Vercel's **Preview** environment only after confirming both URLs point to that preview branch. The script can check that the URLs match each other; it cannot determine whether a preview URL belongs to production.
3. Push a branch or open a pull request. Vercel builds the app and migrates that preview's database before publishing it.

Use a preview-specific `MCP_SERVER_URL` when testing OAuth in a preview. The production value must remain the canonical production URL.

### One-off production commands

For manual Prisma commands from your machine, create an ignored `.env.production.local` from `.env.production.example`, then run:

```bash
npm run db:migrate:prod
npm run db:seed:prod
```

Use `db:migrate:prod` for production because it runs `prisma migrate deploy`, which applies existing migrations without creating new ones.

In another CI system that already supplies database environment variables, use `npm run db:migrate:deploy`. Run it in the deployment's dependency chain rather than an independent job that can finish after application deployment.

## MCP

The optional `/api/mcp` endpoint uses `MCP_SERVER_URL` and `MCP_ALLOW_WRITES`. Configure them in `.env.local` for development or in Vercel environment variables for production, and apply the MCP OAuth migration before enabling the endpoint. Clients authorize through the app's sign-in page and automatically refresh their access tokens. The old `MCP_USERNAME` and `MCP_API_TOKEN` variables are no longer used. See [MCP.md](MCP.md) for setup, available tools, and client examples.
