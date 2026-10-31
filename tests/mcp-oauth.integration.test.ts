import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { test } from "node:test";
import { Client as PgClient } from "pg";
import { PrismaClient, Role } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import { loginReturnTo } from "@/lib/login-return-to";

const databaseUrl = process.env.MCP_TEST_DATABASE_URL;

test("OAuth authorization and refresh against isolated PostgreSQL tables", { skip: !databaseUrl }, async (t) => {
  const schema = `mcp_test_${randomUUID().replaceAll("-", "")}`;
  const admin = new PgClient({ connectionString: databaseUrl });
  await admin.connect();
  const database = new PrismaClient({ adapter: new PrismaPg(databaseUrl!, { schema }) });
  const shared = globalThis as unknown as { prisma?: PrismaClient };
  const originalPrisma = shared.prisma;
  const originalUrl = process.env.MCP_SERVER_URL;
  const originalWrites = process.env.MCP_ALLOW_WRITES;
  t.after(async () => {
    shared.prisma = originalPrisma;
    if (originalUrl === undefined) delete process.env.MCP_SERVER_URL;
    else process.env.MCP_SERVER_URL = originalUrl;
    if (originalWrites === undefined) delete process.env.MCP_ALLOW_WRITES;
    else process.env.MCP_ALLOW_WRITES = originalWrites;
    await database.$disconnect();
    await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin.end();
  });
  await admin.query(`CREATE SCHEMA "${schema}"`);
  await admin.query(`SET search_path TO "${schema}"`);
  const migrations = (await readdir(new URL("../prisma/migrations/", import.meta.url))).sort();
  for (const migration of migrations) {
    if (/^\d/.test(migration)) await admin.query(await readFile(new URL(`../prisma/migrations/${migration}/migration.sql`, import.meta.url), "utf8"));
  }
  shared.prisma = database;
  process.env.MCP_SERVER_URL = "https://budget.example/api/mcp";
  process.env.MCP_ALLOW_WRITES = "1";
  const oauth = await import("@/lib/mcp/oauth");
  const { handleOAuthRequest } = await import("@/lib/mcp/oauth-http");
  const { getMcpConfig } = await import("@/lib/mcp/config");
  const { POST: mcpRequest } = await import("@/app/api/mcp/route");
  const config = getMcpConfig()!;
  const user = await database.user.create({ data: { username: "oauth-test", passwordHash: "unused", salt: "unused" } });
  const verifier = "a".repeat(43);
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const redirectUri = "http://127.0.0.1:5555/callback";

  async function register() {
    return oauth.registerOAuthClient({ client_name: "Test AI client", redirect_uris: [redirectUri], token_endpoint_auth_method: "none" });
  }
  async function authorization(clientId: string, scope = "budget:read") {
    const params = new URLSearchParams({
      client_id: clientId, redirect_uri: redirectUri, response_type: "code", resource: config.resource,
      code_challenge_method: "S256", code_challenge: challenge, state: "client-state", scope
    });
    const callback = new URL(await oauth.completeAuthorization(params, user.id, true, config));
    assert.equal(callback.searchParams.get("state"), "client-state");
    return { params, code: callback.searchParams.get("code")! };
  }
  async function tokenRequest(values: Record<string, string>) {
    return handleOAuthRequest("token", new Request(`${config.resource}/oauth/token`, {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(values)
    }));
  }
  async function fixture(scope = "budget:read") {
    const client = await register();
    const { code, params } = await authorization(client.client_id, scope);
    const exchange = { grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri, client_id: client.client_id, resource: config.resource };
    const response = await tokenRequest(exchange);
    assert.equal(response.status, 200, await response.clone().text());
    const tokens = await response.json() as OAuthTokens & { refresh_token: string };
    return { client, code, params, exchange, tokens };
  }
  async function refresh(clientId: string, token: string, changes: Record<string, string> = {}) {
    return tokenRequest({ grant_type: "refresh_token", client_id: clientId, refresh_token: token, resource: config.resource, ...changes });
  }
  async function callMcp(token: string) {
    return mcpRequest(new Request(config.resource, {
      method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
    }));
  }

  await t.test("discovery advertises refresh, PKCE, registration, and the correct resource", async () => {
    const metadata = await (await handleOAuthRequest("authorization-metadata")).json();
    assert.ok(metadata.grant_types_supported.includes("refresh_token"));
    assert.deepEqual(metadata.code_challenge_methods_supported, ["S256"]);
    const resource = await (await handleOAuthRequest("resource-metadata")).json();
    assert.equal(resource.resource, config.resource);
    assert.deepEqual(resource.authorization_servers, [config.origin]);
  });

  await t.test("registration rejects insecure and fragmented redirects", async () => {
    for (const uri of ["http://untrusted.example/callback", "https://example.com/callback#fragment", "javascript:alert(1)"]) {
      await assert.rejects(oauth.registerOAuthClient({ redirect_uris: [uri] }), { code: "invalid_client_metadata" });
    }
    const client = await register();
    await assert.rejects(oauth.validateAuthorizationRequest(new URLSearchParams({
      client_id: client.client_id, redirect_uri: "https://unregistered.example/callback", response_type: "code", resource: config.resource,
      code_challenge: challenge, code_challenge_method: "S256"
    }), config), { code: "invalid_request" });
  });

  await t.test("PKCE failures do not consume codes and code replay revokes issued tokens", async () => {
    const client = await register();
    const { code } = await authorization(client.client_id);
    const values = { grant_type: "authorization_code", client_id: client.client_id, code, code_verifier: "b".repeat(43), redirect_uri: redirectUri, resource: config.resource };
    assert.equal((await tokenRequest(values)).status, 400);
    values.code_verifier = verifier;
    const response = await tokenRequest(values);
    assert.equal(response.status, 200);
    const tokens = await response.json();
    assert.equal((await callMcp(tokens.access_token)).status, 200);
    assert.equal((await tokenRequest(values)).status, 400);
    assert.equal((await callMcp(tokens.access_token)).status, 401);
  });

  await t.test("access expires after 15 minutes, refresh rotates both tokens, and replay revokes the family", async () => {
    const { client, tokens } = await fixture();
    assert.ok(tokens.expires_in! > 895 && tokens.expires_in! <= 900);
    const grant = await database.mcpGrant.findUniqueOrThrow({ where: { accessTokenHash: oauth.hashOAuthToken(tokens.access_token) } });
    assert.notEqual(grant.accessTokenHash, tokens.access_token);
    const stored = await database.mcpRefreshToken.findFirstOrThrow({ where: { grantId: grant.id } });
    assert.notEqual(stored.tokenHash, tokens.refresh_token);
    await database.mcpGrant.update({ where: { id: grant.id }, data: { accessExpiresAt: new Date(0) } });
    assert.equal((await callMcp(tokens.access_token)).status, 401);
    const response = await refresh(client.client_id, tokens.refresh_token);
    assert.equal(response.status, 200);
    const replacement = await response.json();
    assert.notEqual(replacement.access_token, tokens.access_token);
    assert.notEqual(replacement.refresh_token, tokens.refresh_token);
    assert.equal((await callMcp(replacement.access_token)).status, 200);
    assert.equal((await callMcp(tokens.access_token)).status, 401);
    assert.equal((await refresh(client.client_id, tokens.refresh_token)).status, 400);
    assert.equal((await callMcp(replacement.access_token)).status, 401);
    assert.equal((await refresh(client.client_id, replacement.refresh_token)).status, 400);
  });

  await t.test("concurrent refreshes cannot issue two usable replacements", async () => {
    const { client, tokens } = await fixture();
    const responses = await Promise.all([refresh(client.client_id, tokens.refresh_token), refresh(client.client_id, tokens.refresh_token)]);
    assert.deepEqual(responses.map((response) => response.status).sort(), [200, 400]);
    const issued = await responses.find((response) => response.status === 200)!.json();
    assert.equal((await callMcp(issued.access_token)).status, 401);
  });

  await t.test("refresh is bound to its client, resource, and original scopes", async () => {
    const { client, tokens } = await fixture();
    const other = await register();
    assert.equal((await refresh(other.client_id, tokens.refresh_token)).status, 400);
    assert.equal((await refresh(client.client_id, tokens.refresh_token, { resource: "https://elsewhere.example/api/mcp" })).status, 400);
    const escalation = await refresh(client.client_id, tokens.refresh_token, { scope: "budget:read budget:write" });
    assert.equal(escalation.status, 400);
    assert.equal((await escalation.json()).error, "invalid_scope");
    assert.equal((await refresh(client.client_id, tokens.refresh_token)).status, 200);
  });

  await t.test("write scope requires approval and can be reduced but cannot be regained by refresh", async () => {
    const { client, tokens } = await fixture("budget:read budget:write");
    assert.equal((await (await callMcp(tokens.access_token)).json()).result.tools.length, 8);
    process.env.MCP_ALLOW_WRITES = "0";
    assert.equal((await (await callMcp(tokens.access_token)).json()).result.tools.length, 3);
    process.env.MCP_ALLOW_WRITES = "true";
    const narrowed = await refresh(client.client_id, tokens.refresh_token, { scope: "budget:read" });
    assert.equal(narrowed.status, 200);
    const replacement = await narrowed.json();
    assert.equal((await (await callMcp(replacement.access_token)).json()).result.tools.length, 3);
    const expansion = await refresh(client.client_id, replacement.refresh_token, { scope: "budget:read budget:write" });
    assert.equal(expansion.status, 400);
    assert.equal((await expansion.json()).error, "invalid_scope");
  });

  await t.test("expired authorization codes cannot be exchanged", async () => {
    const client = await register();
    const { code } = await authorization(client.client_id);
    await database.mcpAuthorizationCode.update({ where: { codeHash: oauth.hashOAuthToken(code) }, data: { expiresAt: new Date(0) } });
    const response = await tokenRequest({ grant_type: "authorization_code", client_id: client.client_id, code, code_verifier: verifier, redirect_uri: redirectUri, resource: config.resource });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, "invalid_grant");
  });

  await t.test("refresh lifetime is absolute and cannot be extended", async () => {
    const { client, tokens } = await fixture();
    const before = await database.mcpGrant.findUniqueOrThrow({ where: { accessTokenHash: oauth.hashOAuthToken(tokens.access_token) } });
    const response = await refresh(client.client_id, tokens.refresh_token);
    assert.equal(response.status, 200);
    const replacement = await response.json();
    const after = await database.mcpGrant.findUniqueOrThrow({ where: { id: before.id } });
    assert.equal(after.refreshExpiresAt.getTime(), before.refreshExpiresAt.getTime());
    await database.mcpGrant.update({ where: { id: before.id }, data: { refreshExpiresAt: new Date(0) } });
    assert.equal((await refresh(client.client_id, replacement.refresh_token)).status, 400);
    assert.equal((await callMcp(replacement.access_token)).status, 401);
  });

  await t.test("revocation rejects access and refresh immediately", async () => {
    const { client, tokens } = await fixture();
    const response = await handleOAuthRequest("revoke", new Request(`${config.resource}/oauth/revoke`, {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: client.client_id, token: tokens.refresh_token })
    }));
    assert.equal(response.status, 200);
    assert.equal((await callMcp(tokens.access_token)).status, 401);
    assert.equal((await refresh(client.client_id, tokens.refresh_token)).status, 400);
  });

  await t.test("declining consent returns state and never issues a code", async () => {
    const client = await register();
    const { params } = await authorization(client.client_id);
    const count = await database.mcpAuthorizationCode.count();
    const callback = new URL(await oauth.completeAuthorization(params, user.id, false, config));
    assert.equal(callback.searchParams.get("error"), "access_denied");
    assert.equal(callback.searchParams.get("state"), "client-state");
    assert.equal(callback.searchParams.has("code"), false);
    assert.equal(await database.mcpAuthorizationCode.count(), count);
  });

  await t.test("the SDK discovers OAuth, registers, authorizes, and automatically refreshes", async () => {
    let information: OAuthClientInformationMixed | undefined;
    let tokens: OAuthTokens | undefined;
    let codeVerifier = "";
    let authorizationUrl: URL | undefined;
    const provider: OAuthClientProvider = {
      redirectUrl: redirectUri,
      clientMetadata: { client_name: "SDK integration", redirect_uris: [redirectUri], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] },
      clientInformation: () => information,
      saveClientInformation: (value) => { information = value; },
      tokens: () => tokens,
      saveTokens: (value) => { tokens = value; },
      redirectToAuthorization: (value) => { authorizationUrl = value; },
      saveCodeVerifier: (value) => { codeVerifier = value; },
      codeVerifier: () => codeVerifier
    };
    const transportOptions = {
      authProvider: provider,
      fetch: (async (url, init) => {
        const request = new Request(url, init);
        const pathname = new URL(request.url).pathname;
        if (pathname.includes("oauth-authorization-server")) return handleOAuthRequest("authorization-metadata");
        if (pathname.includes("oauth-protected-resource")) return handleOAuthRequest("resource-metadata");
        if (pathname.endsWith("/register")) return handleOAuthRequest("register", request);
        if (pathname.endsWith("/token")) return handleOAuthRequest("token", request);
        if (pathname === "/api/mcp") return mcpRequest(request);
        return new Response(null, { status: 404 });
      }) as typeof fetch
    };
    const transport = new StreamableHTTPClientTransport(new URL(config.resource), transportOptions);
    const client = new Client({ name: "test", version: "1.0.0" });
    try {
      await assert.rejects(client.connect(transport));
      assert.ok(authorizationUrl);
      const callback = new URL(await oauth.completeAuthorization(authorizationUrl.searchParams, user.id, true, config));
      await transport.finishAuth(callback.searchParams.get("code")!);
      await transport.close();
      await client.connect(new StreamableHTTPClientTransport(new URL(config.resource), transportOptions));
      assert.equal((await client.listTools()).tools.length, 8);
      assert.ok(tokens);
      const previous = tokens.access_token;
      await database.mcpGrant.update({ where: { accessTokenHash: oauth.hashOAuthToken(previous) }, data: { accessExpiresAt: new Date(0) } });
      assert.equal((await client.listTools()).tools.length, 8);
      assert.notEqual(tokens.access_token, previous);
    } finally {
      await client.close();
    }
  });

  await t.test("an admin can create a group, add a 50/50 expense, rename, archive, and reopen it", async () => {
    const adminUser = await database.user.update({ where: { id: user.id }, data: { role: Role.SUPERUSER } });
    const olivia = await database.user.create({ data: { username: "Olivia", passwordHash: "unused", salt: "unused" } });
    const { createBudgetMcpServer } = await import("@/lib/mcp/server");
    const changed: string[] = [];
    const server = createBudgetMcpServer({ user: adminUser, allowWrites: true, onChange: (id) => { changed.push(id); } });
    const client = new Client({ name: "group-management-test", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    try {
      await server.connect(serverTransport);
      await client.connect(clientTransport);
      const toolNames = (await client.listTools()).tools.map(({ name }) => name);
      for (const name of ["list_budget_users", "create_budget_group", "update_budget_group", "set_budget_group_archived"]) {
        assert.ok(toolNames.includes(name));
      }
      const lookup = await client.callTool({ name: "list_budget_users", arguments: { usernameSearch: "olivia" } });
      assert.deepEqual(lookup.structuredContent, { users: [{ id: olivia.id, username: "Olivia", role: Role.USER }] });
      const created = await client.callTool({ name: "create_budget_group", arguments: {
        name: "Border road 10/10–", memberIds: [user.id, olivia.id]
      } });
      assert.equal(created.isError, undefined);
      const groupId = (created.structuredContent as { group: { id: string } }).group.id;
      const expense = {
        groupId, description: "Shared groceries", amount: "42.50", transactionDate: "2026-11-01", paidByUserId: user.id,
        splits: [{ userId: user.id, percentage: 50 }, { userId: olivia.id, percentage: 50 }]
      };
      assert.equal((await client.callTool({ name: "create_transaction", arguments: expense })).isError, undefined);
      assert.equal((await client.callTool({ name: "update_budget_group", arguments: { groupId, name: "Border Road" } })).isError, undefined);
      assert.equal((await database.budgetGroup.findUniqueOrThrow({ where: { id: groupId } })).name, "Border Road");
      assert.equal((await client.callTool({ name: "set_budget_group_archived", arguments: { groupId, archived: true } })).isError, undefined);
      const originalArchive = (await database.budgetGroup.findUniqueOrThrow({ where: { id: groupId } })).archivedAt;
      assert.ok(originalArchive);
      assert.equal((await client.callTool({ name: "create_transaction", arguments: expense })).isError, true);
      assert.equal((await client.callTool({ name: "set_budget_group_archived", arguments: { groupId, archived: true } })).isError, undefined);
      assert.equal((await database.budgetGroup.findUniqueOrThrow({ where: { id: groupId } })).archivedAt?.getTime(), originalArchive.getTime());
      assert.equal((await client.callTool({ name: "set_budget_group_archived", arguments: { groupId, archived: false } })).isError, undefined);
      assert.equal((await client.callTool({ name: "create_transaction", arguments: expense })).isError, undefined);
      assert.equal(await database.budgetGroupMember.count({ where: { groupId } }), 2);
      assert.equal(await database.transaction.count({ where: { groupId } }), 2);
      assert.ok(changed.includes(groupId));
    } finally {
      await client.close();
      await server.close();
      await database.user.update({ where: { id: user.id }, data: { role: Role.USER } });
    }
  });

  await t.test("the Vercel migration gate applies pending migrations, is repeatable, and propagates failures", async () => {
    const load = createRequire(import.meta.url);
    const { deployMigrations } = load("../scripts/migrate-deploy.mjs") as {
      deployMigrations(environment: Record<string, string | undefined>): number;
    };
    const deploymentSchema = `${schema}_deploy`;
    await admin.query(`CREATE SCHEMA "${deploymentSchema}"`);
    try {
      const url = new URL(databaseUrl!);
      url.searchParams.set("schema", deploymentSchema);
      const environment = { ...process.env, VERCEL_ENV: "production", DATABASE_URL: url.href, DATABASE_URL_UNPOOLED: url.href };
      assert.equal(deployMigrations(environment), 0);
      const applied = await admin.query(`SELECT COUNT(*)::int AS count FROM "${deploymentSchema}"."_prisma_migrations" WHERE finished_at IS NOT NULL`);
      assert.equal(applied.rows[0].count, migrations.filter((name) => /^\d/.test(name)).length);
      assert.equal(deployMigrations(environment), 0);
      await admin.query(`UPDATE "${deploymentSchema}"."_prisma_migrations" SET finished_at = NULL, logs = 'Simulated failure for deployment gate test' WHERE migration_name = '20261031204000_mcp_oauth'`);
      assert.notEqual(deployMigrations(environment), 0);
    } finally {
      await admin.query(`DROP SCHEMA "${deploymentSchema}" CASCADE`);
    }
  });
});

test("OAuth login continuation only accepts the local authorization page", () => {
  assert.equal(loginReturnTo("/mcp/authorize?client_id=test"), "/mcp/authorize?client_id=test");
  for (const target of ["https://evil.example/mcp/authorize", "//evil.example/mcp/authorize", "/other", "/mcp/authorize/../../evil"]) {
    assert.equal(loginReturnTo(target), "/budget");
  }
});
