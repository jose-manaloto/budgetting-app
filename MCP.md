# MCP access

Nudget exposes a Model Context Protocol server at `/api/mcp`, using the official [TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/server) and stateless Streamable HTTP with JSON responses. It runs inside Next.js and uses OAuth authorization codes with PKCE and rotating refresh tokens. Each connection acts as the user who approves it.

## Go live

1. Use Node.js 24 and install dependencies with `npm ci`.
2. Commit the new OAuth migration along with the application changes. With the [Vercel/Neon deployment setup](ENVIRONMENTS.md#github--vercel--neon), production migrations run automatically before the new app is published. For a manual rollout, configure the ignored `.env.production.local` and run `npm run db:migrate:prod`. The migration creates OAuth client, authorization code, grant, and refresh token tables without changing budget data.
3. Set these production environment variables:

   ```dotenv
   MCP_SERVER_URL="https://your-domain.example/api/mcp"
   MCP_ALLOW_WRITES="0"
   ```

4. Deploy the changes. Use your canonical public HTTPS domain for `MCP_SERVER_URL`, with no query string or fragment. The app's existing `DATABASE_URL` and authentication settings are still required. For local development use `MCP_SERVER_URL="http://localhost:3000/api/mcp"` in `.env.local`, run `npm run db:migrate:local`, and start `npm run dev`.
5. Connect your MCP client to that URL and sign in with your existing Nudget account when prompted. Review and approve the requested access.

The previous `MCP_USERNAME` and `MCP_API_TOKEN` settings are no longer used. Remove them and any manually configured `Authorization` header from your client. Static shared API tokens are not accepted, so they cannot bypass token expiry. Removing `MCP_SERVER_URL` disables MCP and its OAuth endpoints.

## Connect a client

Use an MCP client that supports Streamable HTTP, OAuth authorization code flow with S256 PKCE, public-client dynamic registration (`token_endpoint_auth_method=none`), and refresh tokens. Add `https://your-domain.example/api/mcp` as the server URL. The client discovers the authorization endpoints, registers its callback, and opens Nudget's sign-in and consent page. No client secret or manually generated API token is needed.

For example, in VS Code's workspace `.vscode/mcp.json`, use the [HTTP server configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration):

```json
{
  "servers": {
    "nudget": {
      "type": "http",
      "url": "https://your-domain.example/api/mcp"
    }
  }
}
```

Connect, approve access, and call `list_budget_groups` to confirm the account and groups. Regular users can access their groups; superusers can access all groups. Current roles and group memberships are checked on each request.

## Token lifetime and refresh

- Access tokens last **15 minutes**. Expired access tokens receive HTTP 401 with `error="invalid_token"`; an OAuth-capable client refreshes and retries automatically.
- Each refresh issues a new access token and a new refresh token, invalidating both previous tokens. Clients must save the replacement refresh token and serialize refresh requests for a connection.
- Reusing a consumed refresh token revokes the entire connection, including its latest tokens. This also applies to simultaneous duplicate refresh requests. The user must then authorize again.
- Connections expire **30 days after authorization**. Refreshing does not extend this deadline. After that, the user signs in and approves access again.
- Tokens and authorization codes are stored as SHA-256 hashes. Authorization codes expire after five minutes and can be used once. Exchanges require the registered callback, client ID, matching MCP resource, and PKCE verifier.
- Users can immediately revoke a connection from **AI connections** in the budget dashboard. The OAuth revocation endpoint also revokes access and refresh tokens together. Resetting an account's password invalidates its existing AI authorizations.
- Refresh cannot add permissions beyond those approved. Disabling `MCP_ALLOW_WRITES` immediately hides write tools even for an existing connection with write scope. Re-enabling writes requires the connection to retain or obtain user-approved write scope.

The implementation follows the [MCP authorization discovery flow](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization) and [refresh token rotation with replay detection](https://www.rfc-editor.org/rfc/rfc9700#section-4.14). Discovery and OAuth token endpoints support browser CORS; the MCP endpoint itself permits an `Origin` header only when it matches the endpoint's origin. Native clients work without an `Origin` header. Persistent SSE streams and MCP sessions are not provided; authenticated `GET` and `DELETE` requests to `/api/mcp` return 405.

## OAuth endpoints

| Endpoint | Purpose |
| --- | --- |
| `/.well-known/oauth-protected-resource/api/mcp` | Resource metadata, also available at `/.well-known/oauth-protected-resource`. |
| `/.well-known/oauth-authorization-server` | Authorization server metadata. |
| `/mcp/authorize` | Sign-in and explicit user consent. |
| `/api/mcp/oauth/register` | Register a public client and exact callback URLs. |
| `/api/mcp/oauth/token` | Exchange an authorization code or refresh token using form-encoded requests. |
| `/api/mcp/oauth/revoke` | Revoke a connection using `client_id` and `token`. |

Supported scopes are `budget:read` and, when `MCP_ALLOW_WRITES="1"` (or `"true"`), `budget:write`. Write scope must be explicitly requested and approved with read scope. HTTPS is required for remote endpoints and callbacks; HTTP callbacks are permitted for loopback hosts only.

When writes are enabled, the initial OAuth challenge includes both scopes so clients request read and write access on connection. If an existing connection is read-only, revoke it under **AI connections**, remove its saved authorization in your MCP client, and connect again. Approve the consent screen that mentions adding, editing, and deleting transactions and changing payment status. Refreshing an existing read-only token cannot add write access.

## Tools


| Tool | Behavior |
| --- | --- |
| `list_budget_groups` | Accessible groups, archive status, member IDs/usernames, and transaction counts. |
| `get_budget_overview` | Members, transactions and split IDs, balances, settlements, and current-user totals. Supports `page`, `limit` (5 or 10), `filter` (`all`, `paid`, `unpaid`), `descriptionSearch`, and `amountSearch`. |
| `get_monthly_overview` | Current user's total share this Auckland calendar month and five most recent transactions. |
| `list_budget_users` | Admin only. Find existing member IDs by username, even before a group exists. Returns public user fields only. |
| `create_budget_group` | Admin only. Create an active group with selected existing members. Requires writes. |
| `update_budget_group` | Admin only. Rename a group while preserving its members and transactions. Requires writes. |
| `set_budget_group_archived` | Admin only. Archive (`archived=true`) or reopen (`archived=false`) a group without deleting its transactions. Requires writes. |
| `create_transaction` | Create an expense with percentage splits. Requires writes. |
| `update_transaction` | Replace an unpaid expense's details and splits. Requires writes. |
| `set_split_paid` | Set a single split's payment status. Requires writes. |
| `set_transaction_paid` | Set payment status for all splits of a transaction. Requires writes. |
| `delete_transaction` | Permanently delete an expense and its splits. Requires writes. |

All monetary results ending in `Cents` are integer NZD cents. For transaction creation and updates, `amount` is a decimal NZD dollar string such as `"12.50"`, and `transactionDate` is a valid `YYYY-MM-DD` date in `Pacific/Auckland`. Split percentages must be whole numbers totaling 100, with no duplicate users. Payers and split participants must be members of the group. Read a group overview to obtain IDs before changing data.

Set `MCP_ALLOW_WRITES="1"` to expose write tools; `"true"` is also supported. Use `"0"` or `"false"` to disable writes. Missing or other values leave writes disabled. Write tools reuse the app's validation and access checks: transactions in archived groups cannot be changed, fully paid transactions cannot be edited, and a payer's split stays paid. Updating a transaction requires every field except `receiptItems`; omitting that field clears existing receipt items. Tool annotations describe read, write, and destructive operations for clients, and successful changes invalidate the app's budget pages.

Group management tools follow Nudget's admin permissions: only a superuser's connection can list all users, create groups, rename groups, or change archive status. Group write tools also require `budget:write` scope and `MCP_ALLOW_WRITES=1`. Archived groups can still be renamed or reopened by an admin; their transaction changes remain blocked.

To create the Border Road group, sign in as an admin, call `list_budget_users` to get your ID and Olivia's ID, and then call `create_budget_group` with:

```json
{
  "name": "Border road 10/10–",
  "memberIds": ["your-user-id", "olivia-user-id"]
}
```

Use the returned group ID and member IDs with `create_transaction`, supplying two splits of 50 percent each and your user ID as `paidByUserId`. Refresh your MCP client's tool list after deploying these tools; existing tokens with write scope do not need new permissions for group management.

Example arguments for `create_transaction`:

```json
{
  "groupId": "group-id-from-list-budget-groups",
  "description": "Groceries",
  "amount": "42.50",
  "transactionDate": "2026-11-01",
  "paidByUserId": "first-member-id",
  "splits": [
    { "userId": "first-member-id", "percentage": 50 },
    { "userId": "second-member-id", "percentage": 50 }
  ]
}
```

## Verification

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

The regular tests mock database calls. To test real token rotation, replay detection, concurrent refreshes, and automatic refresh with the official SDK, explicitly point `MCP_TEST_DATABASE_URL` at your local development PostgreSQL database and run:

```bash
MCP_TEST_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/DATABASE" npm run test:integration
```

The integration tests create a randomly named temporary schema, apply all migrations there, and remove that schema afterward. Existing application tables are not changed. Without `MCP_TEST_DATABASE_URL`, database integration tests are skipped.

HTTP 401 indicates missing, expired, or revoked access credentials; 403 a rejected origin; and 503 missing server configuration. OAuth token errors use `invalid_grant` for expired, reused, or revoked authorization codes and refresh tokens, and `invalid_scope` for permission escalation. Business validation failures are returned as MCP tool errors; unexpected failures are logged on the server with a generic message sent to the client.
