import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { isSecureOAuthUrl, type McpConfig } from "@/lib/mcp/config";

export const accessTokenSeconds = 15 * 60;
export const refreshTokenSeconds = 30 * 24 * 60 * 60;
const codeSeconds = 5 * 60;
const readScope = "budget:read";
const writeScope = "budget:write";

export class OAuthError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

export function hashOAuthToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function secret() {
  return randomBytes(32).toString("base64url");
}

export function supportedScopes(config: McpConfig) {
  return config.allowWrites ? [readScope, writeScope] : [readScope];
}

function parseScope(value: string | null, config: McpConfig) {
  const scopes = [...new Set((value ?? readScope).split(/\s+/).filter(Boolean))];
  if (!scopes.includes(readScope) || scopes.some((scope) => !supportedScopes(config).includes(scope))) {
    throw new OAuthError("invalid_scope", "Request budget:read and, when enabled, budget:write.");
  }
  return scopes.sort().join(" ");
}

export function authorizationServerMetadata(config: McpConfig) {
  return {
    issuer: config.origin,
    authorization_endpoint: `${config.origin}/mcp/authorize`,
    token_endpoint: `${config.resource}/oauth/token`,
    registration_endpoint: `${config.resource}/oauth/register`,
    revocation_endpoint: `${config.resource}/oauth/revoke`,
    scopes_supported: supportedScopes(config),
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"]
  };
}

export function protectedResourceMetadata(config: McpConfig) {
  return {
    resource: config.resource,
    authorization_servers: [config.origin],
    scopes_supported: supportedScopes(config),
    bearer_methods_supported: ["header"],
    resource_name: "Nudget"
  };
}

const registrationSchema = z.object({
  client_name: z.string().trim().min(1).max(100).default("AI client"),
  redirect_uris: z.array(z.string().max(2048).refine(isSecureOAuthUrl)).min(1).max(10),
  token_endpoint_auth_method: z.literal("none").default("none"),
  grant_types: z.array(z.enum(["authorization_code", "refresh_token"])).default(["authorization_code", "refresh_token"]),
  response_types: z.array(z.literal("code")).default(["code"])
});

export async function registerOAuthClient(input: unknown) {
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success || !parsed.data.grant_types.includes("authorization_code") || !parsed.data.response_types.length) {
    throw new OAuthError("invalid_client_metadata", "Use valid HTTPS redirect URLs (HTTP is allowed on loopback), authorization_code, and public client authentication.");
  }
  const metadata = parsed.data;
  const client = await prisma.mcpOAuthClient.create({
    data: { name: metadata.client_name, redirectUris: metadata.redirect_uris }
  });
  return { ...metadata, client_id: client.id, client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000) };
}

export async function validateAuthorizationRequest(params: URLSearchParams, config: McpConfig) {
  for (const key of params.keys()) {
    if (params.getAll(key).length > 1) throw new OAuthError("invalid_request", "Duplicate authorization parameters.");
  }
  const clientId = params.get("client_id");
  const redirectUri = params.get("redirect_uri");
  const challenge = params.get("code_challenge");
  if (params.get("response_type") !== "code" || params.get("code_challenge_method") !== "S256" ||
    !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge) || params.get("resource") !== config.resource ||
    !clientId || clientId.length > 128 || !redirectUri || (params.get("state")?.length ?? 0) > 2048) {
    throw new OAuthError("invalid_request", "A registered client, matching resource URL, redirect URI, and S256 PKCE challenge are required.");
  }
  const client = await prisma.mcpOAuthClient.findUnique({ where: { id: clientId } });
  if (!client || !client.redirectUris.includes(redirectUri)) {
    throw new OAuthError("invalid_request", "Client or redirect URI is not registered.");
  }
  return { client, redirectUri, challenge, scope: parseScope(params.get("scope"), config), state: params.get("state") };
}

export async function completeAuthorization(params: URLSearchParams, userId: string, approved: boolean, config: McpConfig) {
  const request = await validateAuthorizationRequest(params, config);
  const callback = new URL(request.redirectUri);
  if (request.state !== null) callback.searchParams.set("state", request.state);
  if (!approved) {
    callback.searchParams.set("error", "access_denied");
    return callback.href;
  }
  const code = secret();
  await prisma.mcpAuthorizationCode.create({ data: {
    codeHash: hashOAuthToken(code), clientId: request.client.id, userId,
    redirectUri: request.redirectUri, codeChallenge: request.challenge,
    resource: config.resource, scope: request.scope,
    expiresAt: new Date(Date.now() + codeSeconds * 1000)
  } });
  callback.searchParams.set("code", code);
  return callback.href;
}

function tokenResponse(accessToken: string, refreshToken: string, scope: string, accessExpiresAt: Date) {
  return {
    access_token: accessToken, refresh_token: refreshToken, token_type: "Bearer",
    expires_in: Math.max(1, Math.floor((accessExpiresAt.getTime() - Date.now()) / 1000)), scope
  };
}

export async function exchangeAuthorizationCode(params: URLSearchParams, config: McpConfig) {
  const code = params.get("code");
  const verifier = params.get("code_verifier");
  if (!code || code.length > 256 || !verifier || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) {
    throw new OAuthError("invalid_grant", "A valid authorization code and PKCE verifier are required.");
  }
  const now = new Date(Date.now());
  const result = await prisma.$transaction(async (tx) => {
    const authorization = await tx.mcpAuthorizationCode.findUnique({ where: { codeHash: hashOAuthToken(code) } });
    if (!authorization || authorization.clientId !== params.get("client_id") ||
      authorization.redirectUri !== params.get("redirect_uri") || authorization.resource !== config.resource ||
      params.get("resource") !== config.resource) return null;
    const actualChallenge = createHash("sha256").update(verifier).digest("base64url");
    if (!timingSafeEqual(Buffer.from(actualChallenge), Buffer.from(authorization.codeChallenge))) return null;
    if (authorization.consumedAt) {
      await tx.mcpGrant.updateMany({ where: { authorizationCodeId: authorization.id }, data: { revokedAt: now } });
      return null;
    }
    if (authorization.expiresAt <= now) return null;
    const consumed = await tx.mcpAuthorizationCode.updateMany({
      where: { id: authorization.id, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now }
    });
    if (consumed.count !== 1) {
      await tx.mcpGrant.updateMany({ where: { authorizationCodeId: authorization.id }, data: { revokedAt: now } });
      return null;
    }
    const scope = parseScope(authorization.scope, config);
    const accessToken = secret();
    const refreshToken = secret();
    const accessExpiresAt = new Date(now.getTime() + accessTokenSeconds * 1000);
    await tx.mcpGrant.create({ data: {
      clientId: authorization.clientId, userId: authorization.userId, authorizationCodeId: authorization.id,
      resource: config.resource, scope, accessTokenHash: hashOAuthToken(accessToken), accessExpiresAt,
      refreshExpiresAt: new Date(now.getTime() + refreshTokenSeconds * 1000),
      refreshTokens: { create: { tokenHash: hashOAuthToken(refreshToken) } }
    } });
    return tokenResponse(accessToken, refreshToken, scope, accessExpiresAt);
  });
  if (!result) throw new OAuthError("invalid_grant", "The authorization code is invalid, expired, or already used.");
  return result;
}

export async function refreshAccessToken(params: URLSearchParams, config: McpConfig) {
  const token = params.get("refresh_token");
  if (!token || token.length > 256) throw new OAuthError("invalid_grant", "A refresh token is required.");
  const now = new Date(Date.now());
  // Consume the old refresh token and issue its replacement in one transaction.
  // Returning null, rather than throwing inside the transaction, commits revocation
  // when an already-used refresh token is replayed.
  const result = await prisma.$transaction(async (tx) => {
    const record = await tx.mcpRefreshToken.findUnique({
      where: { tokenHash: hashOAuthToken(token) }, include: { grant: true }
    });
    if (!record || record.grant.clientId !== params.get("client_id") || record.grant.resource !== config.resource ||
      (params.has("resource") && params.get("resource") !== config.resource)) return null;
    const grant = record.grant;
    if (grant.revokedAt || grant.refreshExpiresAt <= now) return null;
    if (record.usedAt) {
      await tx.mcpGrant.updateMany({ where: { id: grant.id }, data: { revokedAt: now } });
      return null;
    }
    const scope = parseScope(params.get("scope") ?? (config.allowWrites ? grant.scope : readScope), config);
    if (scope.split(" ").some((item) => !grant.scope.split(" ").includes(item))) {
      throw new OAuthError("invalid_scope", "Refresh cannot expand the originally authorized permissions.");
    }
    const consumed = await tx.mcpRefreshToken.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: now } });
    if (consumed.count !== 1) {
      await tx.mcpGrant.updateMany({ where: { id: grant.id }, data: { revokedAt: now } });
      return null;
    }
    const accessToken = secret();
    const refreshToken = secret();
    const accessExpiresAt = new Date(Math.min(now.getTime() + accessTokenSeconds * 1000, grant.refreshExpiresAt.getTime()));
    const updated = await tx.mcpGrant.updateMany({
      where: { id: grant.id, revokedAt: null, refreshExpiresAt: { gt: now } },
      data: { accessTokenHash: hashOAuthToken(accessToken), accessExpiresAt, scope }
    });
    if (updated.count !== 1) return null;
    await tx.mcpRefreshToken.create({ data: { grantId: grant.id, tokenHash: hashOAuthToken(refreshToken) } });
    return tokenResponse(accessToken, refreshToken, scope, accessExpiresAt);
  });
  if (!result) throw new OAuthError("invalid_grant", "The refresh token is invalid, expired, revoked, or already used. Authorize again.");
  return result;
}

export async function authenticateMcpRequest(request: Request, config: McpConfig) {
  const token = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const grant = await prisma.mcpGrant.findUnique({
    where: { accessTokenHash: hashOAuthToken(token) },
    include: { user: { select: { id: true, username: true, role: true } } }
  });
  const now = new Date(Date.now());
  if (!grant || grant.revokedAt || grant.accessExpiresAt <= now || grant.refreshExpiresAt <= now ||
    grant.resource !== config.resource || !grant.scope.split(" ").includes(readScope)) return null;
  return { user: grant.user, allowWrites: config.allowWrites && grant.scope.split(" ").includes(writeScope) };
}

export async function revokeOAuthToken(params: URLSearchParams) {
  const token = params.get("token");
  const clientId = params.get("client_id");
  if (!token || token.length > 256 || !clientId) throw new OAuthError("invalid_request", "Token and client_id are required.");
  const tokenHash = hashOAuthToken(token);
  const refresh = await prisma.mcpRefreshToken.findUnique({ where: { tokenHash }, select: { grantId: true } });
  await prisma.mcpGrant.updateMany({
    where: { clientId, OR: [{ accessTokenHash: tokenHash }, ...(refresh ? [{ id: refresh.grantId }] : [])] },
    data: { revokedAt: new Date(Date.now()) }
  });
}
