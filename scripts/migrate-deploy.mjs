import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

export function migrationDatabaseUrl(environment) {
  if (!["production", "preview", "development"].includes(environment.VERCEL_ENV)) {
    throw new Error("VERCEL_ENV must identify production, preview, or development. Enable Vercel's system environment variables for builds.");
  }
  const production = environment.VERCEL_ENV === "production";
  const preview = environment.VERCEL_ENV === "preview" && environment.MIGRATE_PREVIEW_DATABASE === "true";
  if (!production && !preview) return null;

  if (!environment.DATABASE_URL || !environment.DATABASE_URL_UNPOOLED) {
    throw new Error("Automatic migrations require DATABASE_URL and DATABASE_URL_UNPOOLED for this Vercel environment.");
  }
  let runtime;
  let direct;
  try {
    runtime = new URL(environment.DATABASE_URL);
    direct = new URL(environment.DATABASE_URL_UNPOOLED);
  } catch {
    throw new Error("Database environment variables must contain valid PostgreSQL connection URLs.");
  }
  if (![runtime.protocol, direct.protocol].every((protocol) => ["postgres:", "postgresql:"].includes(protocol))) {
    throw new Error("Database environment variables must use the postgres or postgresql protocol.");
  }
  if (direct.hostname.includes("-pooler.")) {
    throw new Error("DATABASE_URL_UNPOOLED must use Neon's direct endpoint, without -pooler in the hostname.");
  }
  if (runtime.hostname.replace(/-pooler(?=\.)/, "") !== direct.hostname ||
    (runtime.port || "5432") !== (direct.port || "5432") || runtime.pathname !== direct.pathname ||
    (runtime.searchParams.get("schema") || "public") !== (direct.searchParams.get("schema") || "public")) {
    throw new Error("Runtime and migration URLs must target the same database and schema in the same Neon branch.");
  }
  return environment.DATABASE_URL_UNPOOLED;
}

export function deployMigrations(environment = process.env) {
  const url = migrationDatabaseUrl(environment);
  if (!url) {
    console.log("Skipping automatic migrations outside production or an explicitly enabled preview database.");
    return 0;
  }
  console.log(`Applying committed Prisma migrations for the ${environment.VERCEL_ENV} deployment.`);
  const result = spawnSync(process.execPath, [
    fileURLToPath(new URL("../node_modules/prisma/build/index.js", import.meta.url)), "migrate", "deploy"
  ], { stdio: "inherit", env: { ...environment, DATABASE_URL_UNPOOLED: url } });
  if (result.error) throw new Error("Unable to start Prisma Migrate.");
  return result.status ?? 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = deployMigrations();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Automatic migrations failed.");
    process.exitCode = 1;
  }
}
