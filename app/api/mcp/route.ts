import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { revalidatePath } from "next/cache";
import { getMcpConfig, hasValidMcpOrigin } from "@/lib/mcp/config";
import { authenticateMcpRequest, supportedScopes } from "@/lib/mcp/oauth";
import { createBudgetMcpServer } from "@/lib/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(status: number, message: string, headers?: Record<string, string>) {
  return Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, {
    status,
    headers: { "Cache-Control": "no-store", ...headers }
  });
}

async function handleRequest(request: Request) {
  if (!hasValidMcpOrigin(request)) {
    return errorResponse(403, "Origin is not allowed.");
  }

  const config = getMcpConfig();
  if (!config) {
    return errorResponse(503, "MCP is not configured.");
  }
  try {
    const auth = await authenticateMcpRequest(request, config);
    if (!auth) {
      const invalidToken = request.headers.has("authorization") ? ', error="invalid_token"' : "";
      return errorResponse(401, "A valid, unexpired MCP access token is required.", {
        "WWW-Authenticate": `Bearer resource_metadata="${config.origin}/.well-known/oauth-protected-resource/api/mcp", scope="${supportedScopes(config).join(" ")}"${invalidToken}`
      });
    }
    if (request.method !== "POST") {
      return errorResponse(405, "This stateless MCP endpoint supports POST requests only.", { Allow: "POST" });
    }

    // A fresh server and transport for every request keeps credentials and request
    // state isolated, and works across multiple serverless instances.
    const server = createBudgetMcpServer({
      user: auth.user,
      allowWrites: auth.allowWrites,
      onChange(groupId) {
        revalidatePath("/budget");
        revalidatePath(`/budget/groups/${groupId}`);
        revalidatePath(`/budget/groups/${groupId}/members`);
      }
    });
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

    try {
      await server.connect(transport);
      const response = await transport.handleRequest(request);
      response.headers.set("Cache-Control", "no-store");
      return response;
    } finally {
      await server.close();
    }
  } catch (error) {
    console.error("MCP request failed.", error);
    return errorResponse(500, "Unable to process the MCP request.");
  }
}

export { handleRequest as POST, handleRequest as GET, handleRequest as DELETE };
