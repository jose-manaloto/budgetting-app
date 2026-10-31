import { revokeMcpConnectionAction } from "@/app/mcp/actions";
import { Brand } from "@/app/Brand";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function McpConnectionsPage() {
  const user = await requireUser();
  const grants = await prisma.mcpGrant.findMany({
    where: { userId: user.id, revokedAt: null, refreshExpiresAt: { gt: new Date() } },
    select: { id: true, scope: true, refreshExpiresAt: true, client: { select: { name: true } } },
    orderBy: { createdAt: "desc" }
  });
  return (
    <main className="app-shell">
      <header className="app-nav">
        <Brand href="/budget" />
        <LoadingLink className="button button-secondary button-small" href="/budget">Dashboard</LoadingLink>
      </header>
      <section className="page-heading"><div><h1>AI connections</h1><p>Manage apps you have authorized to access your budget.</p></div></section>
      <section className="section"><article className="card">
        {grants.length === 0 ? <p>No active AI connections.</p> : (
          <table className="table responsive-table">
            <thead><tr><th>App</th><th>Access</th><th>Expires</th><th>Action</th></tr></thead>
            <tbody>{grants.map((grant) => (
              <tr key={grant.id}>
                <td data-label="App">{grant.client.name}</td>
                <td data-label="Access">{grant.scope.includes("budget:write") ? "Read and write" : "Read only"}</td>
                <td data-label="Expires">{grant.refreshExpiresAt.toLocaleDateString("en-NZ", { timeZone: "Pacific/Auckland" })}</td>
                <td data-label="Action"><form action={revokeMcpConnectionAction}>
                  <input type="hidden" name="grantId" value={grant.id} />
                  <SubmitButton className="button button-secondary button-small" loadingText="Revoking...">Revoke access</SubmitButton>
                </form></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </article></section>
    </main>
  );
}
