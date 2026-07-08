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

Production values should live in Vercel environment variables. For one-off production Prisma commands from your machine, create an ignored `.env.production.local` from `.env.production.example`, then run:

```bash
npm run db:migrate:prod
npm run db:seed:prod
```

Use `db:migrate:prod` for production because it runs `prisma migrate deploy`, which applies existing migrations without creating new ones.
