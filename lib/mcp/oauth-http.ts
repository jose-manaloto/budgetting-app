import { getMcpConfig } from "@/lib/mcp/config";
import {
  authorizationServerMetadata, protectedResourceMetadata, registerOAuthClient,
  exchangeAuthorizationCode, refreshAccessToken, revokeOAuthToken, OAuthError
} from "@/lib/mcp/oauth";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Cache-Control": "no-store",
  Pragma: "no-cache"
};

export function oauthPreflight() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new OAuthError("invalid_request", "A request body is required.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 16384) {
        await reader.cancel();
        throw new OAuthError("invalid_request", "Request body is too large.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function handleOAuthRequest(kind: "authorization-metadata" | "resource-metadata" | "register" | "token" | "revoke", request?: Request) {
  try {
    const config = getMcpConfig();
    if (!config) throw new OAuthError("temporarily_unavailable", "MCP_SERVER_URL is not configured.", 503);
    if (kind === "authorization-metadata") return Response.json(authorizationServerMetadata(config), { headers: corsHeaders });
    if (kind === "resource-metadata") return Response.json(protectedResourceMetadata(config), { headers: corsHeaders });
    if (!request) throw new OAuthError("invalid_request", "A request is required.");
    const body = await readBody(request);
    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (kind === "register") {
      if (contentType !== "application/json") throw new OAuthError("invalid_request", "Use application/json.", 415);
      let input: unknown;
      try { input = JSON.parse(body); } catch { throw new OAuthError("invalid_client_metadata", "Invalid JSON."); }
      return Response.json(await registerOAuthClient(input), { status: 201, headers: corsHeaders });
    }
    if (contentType !== "application/x-www-form-urlencoded") throw new OAuthError("invalid_request", "Use application/x-www-form-urlencoded.", 415);
    const params = new URLSearchParams(body);
    for (const key of params.keys()) {
      if (params.getAll(key).length > 1) throw new OAuthError("invalid_request", "Duplicate request parameters.");
    }
    if (request.headers.has("authorization") || params.has("client_secret")) {
      throw new OAuthError("invalid_client", "Only public clients with token_endpoint_auth_method=none are supported.", 401);
    }
    if (!params.get("client_id") || params.get("client_id")!.length > 128) throw new OAuthError("invalid_client", "client_id is required.");
    if (kind === "revoke") {
      await revokeOAuthToken(params);
      return new Response(null, { status: 200, headers: corsHeaders });
    }
    const grant = params.get("grant_type");
    const tokens = grant === "authorization_code" ? await exchangeAuthorizationCode(params, config)
      : grant === "refresh_token" ? await refreshAccessToken(params, config)
      : null;
    if (!tokens) throw new OAuthError("unsupported_grant_type", "Use authorization_code or refresh_token.");
    return Response.json(tokens, { headers: corsHeaders });
  } catch (error) {
    if (!(error instanceof OAuthError)) console.error("MCP OAuth request failed.", error);
    return Response.json({
      error: error instanceof OAuthError ? error.code : "server_error",
      error_description: error instanceof OAuthError ? error.message : "Unable to process authorization."
    }, { status: error instanceof OAuthError ? error.status : 500, headers: corsHeaders });
  }
}
