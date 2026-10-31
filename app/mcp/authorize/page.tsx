import { redirect } from "next/navigation";
import { authorizeMcpAction } from "@/app/mcp/actions";
import { Brand } from "@/app/Brand";
import { getCurrentUser } from "@/lib/auth";
import { getMcpConfig } from "@/lib/mcp/config";
import { OAuthError, validateAuthorizationRequest } from "@/lib/mcp/oauth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connect an AI client | Nudget", referrer: "no-referrer" };

export default async function AuthorizeMcpPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const values = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) value.forEach((item) => query.append(key, item));
    else if (value !== undefined) query.set(key, value);
  }
  const config = getMcpConfig();
  let authorization;
  let message;
  try {
    if (!config || query.toString().length > 8192) throw new OAuthError("invalid_request", "AI connections are unavailable or the request is invalid.");
    authorization = await validateAuthorizationRequest(query, config);
  } catch (error) {
    message = error instanceof OAuthError ? error.message : "Unable to load this authorization request.";
  }
  if (!authorization) {
    return <main className="auth-shell"><section className="auth-card"><h1>Cannot connect</h1><p>{message}</p></section></main>;
  }
  const user = await getCurrentUser();
  if (!user) {
    const returnTo = `/mcp/authorize?${query}`;
    redirect(`/login?${new URLSearchParams({ returnTo })}`);
  }
  const canWrite = authorization.scope.split(" ").includes("budget:write");
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Brand href="/budget" />
        <h1>Connect {authorization.client.name}?</h1>
        <p>Signed in as <strong>{user.username}</strong>. This app is requesting access to your budget groups, transactions, balances, and settlements.</p>
        <p>{canWrite ? "It can also add, edit, and delete transactions, and change payment status." : "It can read your budget data."}</p>
        <p>The connection lasts for 30 days unless you revoke it earlier in AI connections.</p>
        <p>Return address: <span className="receipt-items-note">{authorization.redirectUri}</span></p>
        <form action={authorizeMcpAction}>
          <input type="hidden" name="query" value={query.toString()} />
          <button className="button" name="decision" value="allow" type="submit">Allow access</button>
          <button className="button button-secondary" name="decision" value="deny" type="submit">Cancel</button>
        </form>
      </section>
    </main>
  );
}
