import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test, type TestContext } from "node:test";
import { Role } from "@prisma/client";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { GET, POST, DELETE } from "@/app/api/mcp/route";
import { prisma } from "@/lib/db";
import { getMcpConfig } from "@/lib/mcp/config";
import { createBudgetMcpServer } from "@/lib/mcp/server";

const token = Buffer.alloc(32, 1).toString("base64url");
const user = { id: "alice", username: "alice", role: Role.USER };
const group = { id: "group", name: "Flat", archivedAt: null, createdByUserId: "alice" };
const expense = {
  groupId: "group",
  description: "Groceries",
  amount: "42.50",
  transactionDate: "2026-11-01",
  paidByUserId: "alice",
  splits: [{ userId: "alice", percentage: 50 }, { userId: "bob", percentage: 50 }]
};
const originalDelegates = {
  user: prisma.user,
  budgetGroup: prisma.budgetGroup,
  budgetGroupMember: prisma.budgetGroupMember,
  transaction: prisma.transaction,
  transactionSplit: prisma.transactionSplit,
  mcpGrant: prisma.mcpGrant
};
let originalConfig: Record<string, string | undefined>;

beforeEach(() => {
  originalConfig = Object.fromEntries(["MCP_SERVER_URL", "MCP_ALLOW_WRITES"].map((key) => [key, process.env[key]]));
  process.env.MCP_SERVER_URL = "http://localhost:3000/api/mcp";
  delete process.env.MCP_ALLOW_WRITES;

  // Plain delegates work with Node's mock tracker; fail closed on unmocked queries.
  Object.assign(prisma, Object.fromEntries(Object.keys(originalDelegates).map((model) => [
    model,
    Object.fromEntries(["findUnique", "findFirst", "findMany", "count", "create", "update", "updateMany", "delete"].map((method) => [
      method, () => { throw new Error(`Unexpected database query: ${model}.${method}`); }
    ]))
  ])));
});

afterEach(() => {
  mock.restoreAll();
  Object.assign(prisma, originalDelegates);
  for (const [key, value] of Object.entries(originalConfig)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function request(body: unknown, headers: Record<string, string> = {}, method = "POST") {
  return new Request("http://localhost:3000/api/mcp", {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...headers
    },
    body: method === "POST" ? JSON.stringify(body) : undefined
  });
}

async function clientFor(t: TestContext, options: { allowWrites?: boolean; admin?: boolean; onChange?: (groupId: string) => void } = {}) {
  const server = createBudgetMcpServer({
    user: options.admin ? { ...user, role: Role.SUPERUSER } : user,
    allowWrites: options.allowWrites,
    onChange: options.onChange
  });
  const client = new Client({ name: "test", version: "1.0.0" });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  t.after(async () => { await client.close(); await server.close(); });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  return client;
}

function mockActiveGroup() {
  return mock.method(prisma.budgetGroup, "findFirst", async () => group);
}

function validGrant() {
  return {
    id: "grant", user, scope: "budget:read", resource: "http://localhost:3000/api/mcp",
    accessExpiresAt: new Date(Date.now() + 900000), refreshExpiresAt: new Date(Date.now() + 2592000000), revokedAt: null as Date | null
  };
}

test("MCP requires a canonical HTTPS server URL, allowing HTTP only for loopback", async () => {
  for (const value of ["", "not-a-url", "http://example.com/api/mcp", "https://example.com/other", "https://example.com/api/mcp?query=x", "https://user:pass@example.com/api/mcp"]) {
    process.env.MCP_SERVER_URL = value;
    assert.equal(getMcpConfig(), null);
    assert.equal((await POST(request({}))).status, 503);
  }
  process.env.MCP_SERVER_URL = "https://example.com/api/mcp";
  assert.equal(getMcpConfig()?.resource, "https://example.com/api/mcp");
});

test("writes accept 1 and true, and reject other values", () => {
  for (const value of ["0", "false", "TRUE", "2", "01", "1 ", ""]) {
    process.env.MCP_ALLOW_WRITES = value;
    assert.equal(getMcpConfig()?.allowWrites, false);
  }
  for (const value of ["1", "true"]) {
    process.env.MCP_ALLOW_WRITES = value;
    assert.equal(getMcpConfig()?.allowWrites, true);
  }
});

test("missing or invalid bearer credentials are rejected before querying the database", async () => {
  const findGrant = mock.method(prisma.mcpGrant, "findUnique", async () => { throw new Error("Must not query"); });
  for (const authorization of ["", "Basic abc", "Bearer wrong", `Bearer ${token} extra`]) {
    const response = await POST(request({}, { authorization, cookie: `budget_session=${token}` }));
    assert.equal(response.status, 401);
    assert.match(response.headers.get("www-authenticate") ?? "", /resource_metadata="http:\/\/localhost:3000\/\.well-known\/oauth-protected-resource\/api\/mcp"/);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
  assert.equal(findGrant.mock.callCount(), 0);
});

test("cross-origin and null-origin requests are rejected", async () => {
  for (const origin of ["https://untrusted.example", "null", "http://localhost:3000.evil.example"]) {
    assert.equal((await POST(request({}, { origin }))).status, 403);
  }
});

test("OAuth challenges request write permission when writes are enabled", async () => {
  for (const [value, scope] of [["0", "budget:read"], ["1", "budget:read budget:write"]]) {
    process.env.MCP_ALLOW_WRITES = value;
    const response = await POST(request({}, { authorization: "" }));
    assert.equal(response.status, 401);
    assert.ok(response.headers.get("www-authenticate")?.includes(`scope="${scope}"`));
  }
});

test("tokens with write scope expose write tools only while writes are enabled", async () => {
  let scope = "budget:read budget:write";
  mock.method(prisma.mcpGrant, "findUnique", async () => ({ ...validGrant(), scope }));
  process.env.MCP_ALLOW_WRITES = "1";
  const listTools = () => POST(request({ jsonrpc: "2.0", id: 1, method: "tools/list" }));
  const writeResponse = await listTools();
  assert.equal(writeResponse.status, 200);
  const writeTools = (await writeResponse.json()).result.tools as { name: string }[];
  assert.ok(writeTools.some(({ name }) => name === "create_transaction"));
  assert.equal(writeTools.length, 8);
  scope = "budget:read";
  assert.equal((await (await listTools()).json()).result.tools.length, 3);
  scope = "budget:read budget:write";
  process.env.MCP_ALLOW_WRITES = "0";
  assert.equal((await (await listTools()).json()).result.tools.length, 3);
});

test("GET and DELETE report unsupported session features", async () => {
  mock.method(prisma.mcpGrant, "findUnique", async () => validGrant());
  for (const [method, handler] of [["GET", GET], ["DELETE", DELETE]] as const) {
    const response = await handler(request(null, {}, method));
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "POST");
  }
});

test("unknown access tokens are rejected", async () => {
  mock.method(prisma.mcpGrant, "findUnique", async () => null);
  assert.equal((await POST(request({}))).status, 401);
});

test("the real SDK client initializes and lists tools through the stateless HTTP endpoint", async (t) => {
  let revoked = false;
  const findGrant = mock.method(prisma.mcpGrant, "findUnique", async () => ({ ...validGrant(), revokedAt: revoked ? new Date() : null }));
  const client = new Client({ name: "http-test", version: "1.0.0" });
  t.after(() => client.close());
  const transport = new StreamableHTTPClientTransport(new URL("http://localhost:3000/api/mcp"), {
    requestInit: { headers: { authorization: `Bearer ${token}`, origin: "http://localhost:3000" } },
    fetch: async (url, init) => {
      const response = await POST(new Request(url, init));
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("mcp-session-id"), null);
      return response;
    }
  });
  await client.connect(transport);
  assert.equal(client.getServerVersion()?.name, "nudget");
  assert.equal((await client.listTools()).tools.length, 3);
  assert.ok(findGrant.mock.callCount() >= 3);
  revoked = true;
  await assert.rejects(client.listTools());
});

test("expired, revoked, and wrong-resource tokens fail before budget queries", async () => {
  const grant = validGrant();
  const find = mock.method(prisma.mcpGrant, "findUnique", async () => grant);
  for (const changes of [
    { accessExpiresAt: new Date(0) }, { refreshExpiresAt: new Date(0) },
    { revokedAt: new Date() }, { resource: "https://other.example/api/mcp" }
  ]) {
    find.mock.mockImplementation(async () => ({ ...grant, ...changes }));
    const response = await POST(request({}));
    assert.equal(response.status, 401);
    assert.match(response.headers.get("www-authenticate") ?? "", /invalid_token/);
  }
});

test("read-only servers omit and reject write tools", async (t) => {
  const client = await clientFor(t);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(({ name }) => name), ["list_budget_groups", "get_budget_overview", "get_monthly_overview"]);
  assert.ok(tools.every(({ annotations }) => annotations?.readOnlyHint));
  assert.equal((await client.callTool({ name: "delete_transaction", arguments: { groupId: "group", transactionId: "expense" } })).isError, true);
});

test("group management tools require an admin and write authorization", async (t) => {
  const groupTools = ["create_budget_group", "update_budget_group", "set_budget_group_archived"];
  const adminReadOnly = await clientFor(t, { admin: true });
  const readTools = (await adminReadOnly.listTools()).tools.map(({ name }) => name);
  assert.ok(readTools.includes("list_budget_users"));
  assert.ok(groupTools.every((name) => !readTools.includes(name)));
  const regularWriter = await clientFor(t, { allowWrites: true });
  const regularTools = (await regularWriter.listTools()).tools.map(({ name }) => name);
  assert.ok(!regularTools.includes("list_budget_users"));
  assert.ok(groupTools.every((name) => !regularTools.includes(name)));
  assert.equal((await regularWriter.callTool({ name: "create_budget_group", arguments: { name: "Border Road", memberIds: ["alice"] } })).isError, true);
  const adminWriter = await clientFor(t, { admin: true, allowWrites: true });
  const adminTools = (await adminWriter.listTools()).tools.map(({ name }) => name);
  assert.ok(groupTools.every((name) => adminTools.includes(name)));
});

test("admins can look up initial group members using only public user fields", async (t) => {
  const find = mock.method(prisma.user, "findMany", async () => [{ id: "olivia", username: "Olivia", role: Role.USER }]);
  const client = await clientFor(t, { admin: true });
  const result = await client.callTool({ name: "list_budget_users", arguments: { usernameSearch: "Olivia" } });
  assert.equal(result.isError, undefined);
  assert.deepEqual(find.mock.calls[0].arguments[0], {
    where: { username: { contains: "Olivia", mode: "insensitive" } },
    select: { id: true, username: true, role: true }, orderBy: { username: "asc" }, take: 50
  });
  assert.deepEqual(result.structuredContent, { users: [{ id: "olivia", username: "Olivia", role: Role.USER }] });
});

test("creating a group validates members, deduplicates IDs, and uses the authenticated creator", async (t) => {
  const members = [{ id: "alice", username: "alice" }, { id: "olivia", username: "Olivia" }];
  const find = mock.method(prisma.user, "findMany", async () => members);
  const create = mock.method(prisma.budgetGroup, "create", async () => ({ ...group, name: "Border road 10/10–" }));
  const changed: string[] = [];
  const client = await clientFor(t, { admin: true, allowWrites: true, onChange: (id) => { changed.push(id); } });
  const result = await client.callTool({ name: "create_budget_group", arguments: {
    name: "  Border road 10/10–  ", memberIds: ["alice", "olivia", "alice"], createdByUserId: "someone-else"
  } });
  assert.equal(result.isError, undefined);
  assert.deepEqual(find.mock.calls[0].arguments[0]?.where, { id: { in: ["alice", "olivia"] } });
  const args = create.mock.calls[0].arguments[0];
  assert.ok(args);
  assert.deepEqual(args.data, {
    name: "Border road 10/10–", createdByUserId: "alice",
    members: { create: [{ userId: "alice", role: Role.SUPERUSER }, { userId: "olivia", role: Role.USER }] }
  });
  assert.deepEqual(result.structuredContent, { group: { ...group, name: "Border road 10/10–", members } });
  assert.deepEqual(changed, ["group"]);
});

test("unknown group members and invalid group input cannot create a group", async (t) => {
  mock.method(prisma.user, "findMany", async () => [{ id: "alice", username: "alice" }]);
  const create = mock.method(prisma.budgetGroup, "create", async () => { throw new Error("Must not create"); });
  const client = await clientFor(t, { admin: true, allowWrites: true });
  const unknown = await client.callTool({ name: "create_budget_group", arguments: { name: "Border Road", memberIds: ["alice", "missing"] } });
  assert.equal(unknown.isError, true);
  assert.match(JSON.stringify(unknown.content), /Choose existing users/);
  for (const args of [{ name: " ", memberIds: ["alice"] }, { name: "Border Road", memberIds: [] }]) {
    assert.equal((await client.callTool({ name: "create_budget_group", arguments: args })).isError, true);
  }
  assert.equal(create.mock.callCount(), 0);
});

test("renaming an archived group preserves its archive state and existing data", async (t) => {
  const archivedAt = new Date("2026-10-01T00:00:00Z");
  mock.method(prisma.budgetGroup, "findFirst", async () => ({ ...group, archivedAt }));
  const update = mock.method(prisma.budgetGroup, "update", async () => ({ ...group, name: "Border Road", archivedAt }));
  const changed: string[] = [];
  const client = await clientFor(t, { admin: true, allowWrites: true, onChange: (id) => { changed.push(id); } });
  const result = await client.callTool({ name: "update_budget_group", arguments: { groupId: "group", name: "  Border Road  " } });
  assert.equal(result.isError, undefined);
  assert.deepEqual(update.mock.calls[0].arguments[0], { where: { id: "group" }, data: { name: "Border Road" } });
  assert.deepEqual(changed, ["group"]);
});

test("archive and reopen preserve a group's members and transactions", async (t) => {
  let archivedAt: Date | null = null;
  mock.method(prisma.budgetGroup, "findFirst", async () => ({ ...group, archivedAt }));
  const update = mock.method(prisma.budgetGroup, "update", async () => ({ ...group, archivedAt }));
  const client = await clientFor(t, { admin: true, allowWrites: true });
  let result = await client.callTool({ name: "set_budget_group_archived", arguments: { groupId: "group", archived: true } });
  assert.equal(result.isError, undefined);
  const firstUpdate = update.mock.calls[0].arguments[0];
  assert.ok(firstUpdate);
  assert.ok(firstUpdate.data.archivedAt instanceof Date);
  assert.deepEqual(firstUpdate.where, { id: "group" });
  assert.deepEqual(Object.keys(firstUpdate.data), ["archivedAt"]);
  archivedAt = firstUpdate.data.archivedAt;
  result = await client.callTool({ name: "set_budget_group_archived", arguments: { groupId: "group", archived: true } });
  assert.equal(result.isError, undefined);
  assert.equal(update.mock.callCount(), 1);
  result = await client.callTool({ name: "set_budget_group_archived", arguments: { groupId: "group", archived: false } });
  assert.equal(result.isError, undefined);
  assert.deepEqual(update.mock.calls[1].arguments[0], { where: { id: "group" }, data: { archivedAt: null } });
});

test("missing groups cannot be renamed or archived", async (t) => {
  mock.method(prisma.budgetGroup, "findFirst", async () => null);
  const update = mock.method(prisma.budgetGroup, "update", async () => { throw new Error("Must not update"); });
  const client = await clientFor(t, { admin: true, allowWrites: true });
  for (const tool of [
    { name: "update_budget_group", arguments: { groupId: "missing", name: "Border Road" } },
    { name: "set_budget_group_archived", arguments: { groupId: "missing", archived: true } }
  ]) {
    const result = await client.callTool(tool);
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result.content), /not found or access denied/);
  }
  assert.equal(update.mock.callCount(), 0);
});

test("group listing preserves the shared membership filter and returns only public user fields", async (t) => {
  const findGroups = mock.method(prisma.budgetGroup, "findMany", async () => [{
    ...group,
    members: [{ user: { id: "alice", username: "alice" } }],
    _count: { transactions: 2, members: 1 }
  }]);
  const client = await clientFor(t);
  const result = await client.callTool({ name: "list_budget_groups", arguments: {} });
  assert.equal(result.isError, undefined);
  assert.deepEqual(findGroups.mock.calls[0].arguments[0]?.where, { members: { some: { userId: "alice" } } });
  assert.deepEqual(result.structuredContent, {
    currency: "NZD", currentUser: user,
    groups: [{ id: "group", name: "Flat", archivedAt: null, members: [{ id: "alice", username: "alice" }], transactionCount: 2 }]
  });
});

test("inaccessible groups return tool errors before reading transactions", async (t) => {
  const findGroup = mock.method(prisma.budgetGroup, "findFirst", async () => null);
  const count = mock.method(prisma.transaction, "count", async () => 0);
  const client = await clientFor(t);
  const result = await client.callTool({ name: "get_budget_overview", arguments: { groupId: "other-group" } });
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result.content), /access denied/);
  assert.equal(count.mock.callCount(), 0);
  assert.deepEqual(findGroup.mock.calls[0].arguments[0]?.where, { id: "other-group", members: { some: { userId: "alice" } } });
});

test("superusers use the existing unrestricted group access rule", async (t) => {
  const findGroup = mock.method(prisma.budgetGroup, "findFirst", async () => null);
  const client = await clientFor(t, { admin: true });
  await client.callTool({ name: "get_budget_overview", arguments: { groupId: "group" } });
  assert.deepEqual(findGroup.mock.calls[0].arguments[0]?.where, { id: "group" });
});

test("overview passes paging and search to the existing budget queries", async (t) => {
  mockActiveGroup();
  mock.method(prisma.transaction, "count", async () => 12);
  mock.method(prisma.budgetGroupMember, "findMany", async () => []);
  const findTransactions = mock.method(prisma.transaction, "findMany", async () => []);
  mock.method(prisma.transactionSplit, "findMany", async () => []);
  const client = await clientFor(t);
  const result = await client.callTool({ name: "get_budget_overview", arguments: {
    groupId: "group", page: 2, limit: 10, filter: "unpaid", descriptionSearch: "groceries", amountSearch: "42.50"
  } });
  assert.equal(result.isError, undefined);
  assert.deepEqual((result.structuredContent as Record<string, unknown>).transactionPagination, {
    page: 2, limit: 10, filter: "unpaid", descriptionSearch: "groceries", amountSearch: "42.50", total: 12, totalPages: 2
  });
  const pageQuery = findTransactions.mock.calls[1].arguments[0];
  assert.equal(pageQuery?.skip, 10);
  assert.equal(pageQuery?.take, 10);
  assert.match(JSON.stringify(pageQuery?.where), /4250/);
  assert.match(JSON.stringify(pageQuery?.where), /groceries/);
});

test("schema rejects invalid dates, oversized amounts, fractional splits, and invalid pages", async (t) => {
  const client = await clientFor(t, { allowWrites: true });
  for (const changes of [{ transactionDate: "2026-02-30" }, { amount: "21474836.48" }, { amount: "12.345" }, { splits: [{ userId: "alice", percentage: 100.5 }] }]) {
    assert.equal((await client.callTool({ name: "create_transaction", arguments: { ...expense, ...changes } })).isError, true);
  }
  assert.equal((await client.callTool({ name: "get_budget_overview", arguments: { groupId: "group", page: 0 } })).isError, true);
});

test("creating an expense preserves actor identity, cents, Auckland dates, and payer payment status", async (t) => {
  mockActiveGroup();
  mock.method(prisma.budgetGroupMember, "findMany", async () => [{ userId: "alice" }, { userId: "bob" }]);
  const create = mock.method(prisma.transaction, "create", async () => ({ id: "new-expense" }));
  const changed: string[] = [];
  const client = await clientFor(t, { allowWrites: true, onChange: (groupId) => { changed.push(groupId); } });
  const result = await client.callTool({ name: "create_transaction", arguments: expense });
  assert.equal(result.isError, undefined);
  const args = create.mock.calls[0].arguments[0];
  assert.ok(args);
  const data = args.data;
  assert.equal(data.createdByUserId, "alice");
  assert.equal(data.amountCents, 4250);
  assert.ok(data.transactionDate instanceof Date);
  assert.equal(data.transactionDate.toISOString(), "2026-10-31T11:00:00.000Z");
  assert.ok(data.splits);
  assert.deepEqual(data.splits.create, [
    { userId: "alice", percentage: 50, isPaid: true }, { userId: "bob", percentage: 50, isPaid: false }
  ]);
  assert.deepEqual(changed, ["group"]);
});

test("split validation and member validation run before inserting an expense", async (t) => {
  mockActiveGroup();
  mock.method(prisma.budgetGroupMember, "findMany", async () => [{ userId: "alice" }]);
  const create = mock.method(prisma.transaction, "create", async () => { throw new Error("Must not create"); });
  const client = await clientFor(t, { allowWrites: true });
  for (const [changes, message] of [
    [{ splits: [{ userId: "alice", percentage: 90 }] }, /total 100/],
    [{ splits: [{ userId: "alice", percentage: 50 }, { userId: "alice", percentage: 50 }] }, /only appear once/],
    [{}, /only include members/]
  ] as const) {
    const result = await client.callTool({ name: "create_transaction", arguments: { ...expense, ...changes } });
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result.content), message);
  }
  assert.equal(create.mock.callCount(), 0);
});

test("archived groups reject every write tool before mutation", async (t) => {
  mock.method(prisma.budgetGroup, "findFirst", async () => ({ ...group, archivedAt: new Date() }));
  const client = await clientFor(t, { allowWrites: true });
  const calls = [
    { name: "create_transaction", arguments: expense },
    { name: "update_transaction", arguments: { ...expense, transactionId: "expense" } },
    { name: "delete_transaction", arguments: { groupId: "group", transactionId: "expense" } },
    { name: "set_transaction_paid", arguments: { groupId: "group", transactionId: "expense", isPaid: true } },
    { name: "set_split_paid", arguments: { groupId: "group", splitId: "split", isPaid: true } }
  ];
  for (const call of calls) {
    const result = await client.callTool(call);
    assert.equal(result.isError, true);
    assert.match(JSON.stringify(result.content), /archived/);
  }
});

test("transaction and split IDs must belong to the supplied accessible group", async (t) => {
  mockActiveGroup();
  mock.method(prisma.transaction, "findFirst", async () => null);
  mock.method(prisma.transactionSplit, "findFirst", async () => null);
  const client = await clientFor(t, { allowWrites: true });
  for (const call of [
    { name: "delete_transaction", arguments: { groupId: "group", transactionId: "elsewhere" } },
    { name: "set_transaction_paid", arguments: { groupId: "group", transactionId: "elsewhere", isPaid: true } },
    { name: "set_split_paid", arguments: { groupId: "group", splitId: "elsewhere", isPaid: true } }
  ]) {
    assert.equal((await client.callTool(call)).isError, true);
  }
});

test("marking a transaction unpaid only updates non-payer splits", async (t) => {
  mockActiveGroup();
  mock.method(prisma.transaction, "findFirst", async () => ({ id: "expense" }));
  mock.method(prisma.transaction, "findUnique", async () => ({ groupId: "group", paidByUserId: "alice" }));
  const update = mock.method(prisma.transactionSplit, "updateMany", async () => ({ count: 1 }));
  const client = await clientFor(t, { allowWrites: true });
  const result = await client.callTool({ name: "set_transaction_paid", arguments: { groupId: "group", transactionId: "expense", isPaid: false } });
  assert.equal(result.isError, undefined);
  assert.deepEqual(update.mock.calls[0].arguments[0], {
    where: { transactionId: "expense", userId: { not: "alice" } }, data: { isPaid: false }
  });
});

test("the payer's individual split cannot be marked unpaid", async (t) => {
  mockActiveGroup();
  mock.method(prisma.transactionSplit, "findFirst", async () => ({ id: "split" }));
  mock.method(prisma.transactionSplit, "findUnique", async () => ({ userId: "alice", transaction: { groupId: "group", paidByUserId: "alice" } }));
  const client = await clientFor(t, { allowWrites: true });
  const result = await client.callTool({ name: "set_split_paid", arguments: { groupId: "group", splitId: "split", isPaid: false } });
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result.content), /payer's share stays marked paid/);
});

test("fully paid transactions cannot be edited", async (t) => {
  mockActiveGroup();
  mock.method(prisma.transaction, "findUnique", async () => ({ groupId: "group", paidByUserId: "alice", splits: [{ userId: "alice", isPaid: true }] }));
  const client = await clientFor(t, { allowWrites: true });
  const result = await client.callTool({ name: "update_transaction", arguments: { ...expense, transactionId: "expense" } });
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result.content), /Paid transactions cannot be edited/);
});

test("updating a transaction preserves existing split payments", async (t) => {
  mockActiveGroup();
  mock.method(prisma.transaction, "findUnique", async () => ({
    groupId: "group", paidByUserId: "alice",
    splits: [{ userId: "alice", isPaid: true }, { userId: "bob", isPaid: false }]
  }));
  mock.method(prisma.budgetGroupMember, "findMany", async () => [{ userId: "alice" }, { userId: "bob" }]);
  const update = mock.method(prisma.transaction, "update", async () => ({ id: "expense" }));
  const changed: string[] = [];
  const client = await clientFor(t, { allowWrites: true, onChange: (id) => { changed.push(id); } });
  const result = await client.callTool({ name: "update_transaction", arguments: { ...expense, transactionId: "expense", amount: "50.00" } });
  assert.equal(result.isError, undefined);
  const args = update.mock.calls[0].arguments[0];
  assert.ok(args);
  const data = args.data;
  assert.equal(data.amountCents, 5000);
  assert.equal(data.receiptItems, null);
  assert.deepEqual(data.splits, {
    deleteMany: {},
    create: [{ userId: "alice", percentage: 50, isPaid: true }, { userId: "bob", percentage: 50, isPaid: false }]
  });
  assert.deepEqual(changed, ["group"]);
});

test("marking a member's split paid uses shared validation and reports the updated split", async (t) => {
  mockActiveGroup();
  mock.method(prisma.transactionSplit, "findFirst", async () => ({ id: "split" }));
  mock.method(prisma.transactionSplit, "findUnique", async () => ({ userId: "bob", transaction: { groupId: "group", paidByUserId: "alice" } }));
  const update = mock.method(prisma.transactionSplit, "update", async () => ({ id: "split", isPaid: true }));
  const client = await clientFor(t, { allowWrites: true });
  const result = await client.callTool({ name: "set_split_paid", arguments: { groupId: "group", splitId: "split", isPaid: true } });
  assert.equal(result.isError, undefined);
  assert.deepEqual(update.mock.calls[0].arguments[0], { where: { id: "split" }, data: { isPaid: true } });
  assert.deepEqual(result.structuredContent, { split: { id: "split", isPaid: true } });
});

test("deleting a transaction checks its group and invalidates the changed group", async (t) => {
  mockActiveGroup();
  const find = mock.method(prisma.transaction, "findFirst", async () => ({ id: "expense" }));
  mock.method(prisma.transaction, "findUnique", async () => ({ groupId: "group" }));
  const remove = mock.method(prisma.transaction, "delete", async () => ({ id: "expense" }));
  const changed: string[] = [];
  const client = await clientFor(t, { allowWrites: true, onChange: (id) => { changed.push(id); } });
  const result = await client.callTool({ name: "delete_transaction", arguments: { groupId: "group", transactionId: "expense" } });
  assert.equal(result.isError, undefined);
  assert.deepEqual(find.mock.calls[0].arguments[0]?.where, { id: "expense", groupId: "group" });
  assert.deepEqual(remove.mock.calls[0].arguments[0], { where: { id: "expense" } });
  assert.deepEqual(result.structuredContent, { deletedTransactionId: "expense" });
  assert.deepEqual(changed, ["group"]);
});

test("monthly overview calculates the authenticated user's share and limits recent results", async (t) => {
  const find = mock.method(prisma.transaction, "findMany", async () => Array.from({ length: 6 }, (_, index) => ({
    id: `expense-${index}`, description: "Groceries", amountCents: 1000,
    group: { name: "Flat" }, splits: [{ percentage: 50, isPaid: false }]
  })));
  const client = await clientFor(t);
  const result = await client.callTool({ name: "get_monthly_overview", arguments: {} });
  assert.equal(result.isError, undefined);
  const content = result.structuredContent as { totalCents: number; transactions: unknown[] };
  assert.equal(content.totalCents, 3000);
  assert.equal(content.transactions.length, 5);
  assert.match(JSON.stringify(find.mock.calls[0].arguments[0]?.where), /alice/);
});

test("unexpected database errors do not leak details to the MCP client", async (t) => {
  mock.method(console, "error", () => {});
  mock.method(prisma.budgetGroup, "findMany", async () => { throw new Error("secret database connection string"); });
  const client = await clientFor(t);
  const result = await client.callTool({ name: "list_budget_groups", arguments: {} });
  assert.equal(result.isError, true);
  assert.doesNotMatch(JSON.stringify(result), /secret database/);
  assert.match(JSON.stringify(result), /Unable to complete/);
});
