export function isSecureOAuthUrl(value: string) {
  try {
    const url = new URL(value);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return !url.username && !url.password && !url.hash &&
      (url.protocol === "https:" || (url.protocol === "http:" && loopback));
  } catch {
    return false;
  }
}

export function getMcpConfig() {
  const value = process.env.MCP_SERVER_URL?.trim();
  if (!value || !isSecureOAuthUrl(value)) return null;
  const url = new URL(value);
  if (url.pathname.replace(/\/$/, "") !== "/api/mcp" || url.search) return null;
  return {
    resource: `${url.origin}/api/mcp`,
    origin: url.origin,
    allowWrites: process.env.MCP_ALLOW_WRITES === "1" || process.env.MCP_ALLOW_WRITES === "true"
  };
}

export type McpConfig = NonNullable<ReturnType<typeof getMcpConfig>>;

export function hasValidMcpOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return origin === null || origin === new URL(request.url).origin;
}
