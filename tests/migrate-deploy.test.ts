import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";

// The deployment script is executable JavaScript; require() supports synchronous
// ESM on the project's Node 24 runtime without adding JS files to tsconfig.
const load = createRequire(import.meta.url);
const { migrationDatabaseUrl, deployMigrations } = load("../scripts/migrate-deploy.mjs") as {
  migrationDatabaseUrl(environment: Record<string, string | undefined>): string | null;
  deployMigrations(environment: Record<string, string | undefined>): number;
};

const urls = {
  DATABASE_URL: "postgresql://app:secret@ep-example-pooler.ap-southeast-2.aws.neon.tech/neondb?sslmode=require",
  DATABASE_URL_UNPOOLED: "postgresql://migrator:other-secret@ep-example.ap-southeast-2.aws.neon.tech/neondb?sslmode=require"
};

test("automatic migrations run for production with matching Neon URLs", () => {
  assert.equal(migrationDatabaseUrl({ ...urls, VERCEL_ENV: "production" }), urls.DATABASE_URL_UNPOOLED);
});

test("local builds and previews skip migrations unless explicitly enabled", () => {
  for (const VERCEL_ENV of ["development", "preview"]) {
    assert.equal(migrationDatabaseUrl({ ...urls, VERCEL_ENV }), null);
  }
  assert.equal(deployMigrations({ VERCEL_ENV: "preview" }), 0);
  assert.equal(migrationDatabaseUrl({ ...urls, VERCEL_ENV: "preview", MIGRATE_PREVIEW_DATABASE: "TRUE" }), null);
  assert.equal(migrationDatabaseUrl({ ...urls, VERCEL_ENV: "preview", MIGRATE_PREVIEW_DATABASE: "true" }), urls.DATABASE_URL_UNPOOLED);
});

test("missing or unknown deployment environments fail instead of silently skipping migrations", () => {
  for (const VERCEL_ENV of [undefined, "", "unknown"]) {
    assert.throws(() => migrationDatabaseUrl({ ...urls, VERCEL_ENV }), /VERCEL_ENV must identify/);
  }
});

test("enabled migrations fail closed when either connection string is missing", () => {
  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
    assert.throws(() => migrationDatabaseUrl({ ...urls, [key]: "", VERCEL_ENV: "production" }), /require DATABASE_URL and DATABASE_URL_UNPOOLED/);
  }
});

test("migrations reject a pooled direct connection and mismatched branches, databases, or schemas", () => {
  for (const DATABASE_URL_UNPOOLED of [
    urls.DATABASE_URL,
    urls.DATABASE_URL_UNPOOLED.replace("ep-example.", "ep-other."),
    urls.DATABASE_URL_UNPOOLED.replace("/neondb?", "/otherdb?"),
    urls.DATABASE_URL_UNPOOLED + "&schema=other"
  ]) {
    assert.throws(() => migrationDatabaseUrl({ ...urls, DATABASE_URL_UNPOOLED, VERCEL_ENV: "production" }));
  }
});

test("invalid connection strings fail without including credentials in errors", () => {
  for (const DATABASE_URL_UNPOOLED of ["not-a-url-secret", "https://secret:password@example.com/db"]) {
    assert.throws(() => migrationDatabaseUrl({ ...urls, DATABASE_URL_UNPOOLED, VERCEL_ENV: "production" }), (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.doesNotMatch(error.message, /secret|password/);
      return true;
    });
  }
});
