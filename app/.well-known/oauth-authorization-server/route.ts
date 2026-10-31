import { handleOAuthRequest, oauthPreflight } from "@/lib/mcp/oauth-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() { return handleOAuthRequest("authorization-metadata"); }
export { oauthPreflight as OPTIONS };
