import { handleOAuthRequest, oauthPreflight } from "@/lib/mcp/oauth-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function POST(request: Request) { return handleOAuthRequest("register", request); }
export { oauthPreflight as OPTIONS };
