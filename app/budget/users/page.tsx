import { Role } from "@prisma/client";
import { logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Brand } from "@/app/Brand";
import { CreateUserModal } from "@/app/budget/CreateUserModal";
import { EditUserModal } from "@/app/budget/EditUserModal";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireSuperUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseUrlSearchParam } from "@/lib/transaction-pagination";

export const dynamic = "force-dynamic";

type UsersPageProps = {
  searchParams?: Promise<{
    created?: string;
    error?: string;
    updated?: string;
  }>;
};

export default async function UsersPage({ searchParams }: UsersPageProps) {
  const [params, , users] = await Promise.all([
    searchParams,
    requireSuperUser(),
    prisma.user.findMany({
      orderBy: [{ role: "desc" }, { username: "asc" }],
      select: {
        id: true,
        username: true,
        role: true,
        createdAt: true
      }
    })
  ]);

  return (
    <main className="app-shell">
      <header className="app-nav">
        <Brand href="/budget" />
        <AppHeaderActions>
          <LoadingLink className="button button-secondary button-small" href="/budget">
            <Icon name="dashboard" />
            Dashboard
          </LoadingLink>
          <form action={logoutAction}>
            <SubmitButton className="button button-small" loadingText="Logging out...">
              <Icon name="logout" />
              Logout
            </SubmitButton>
          </form>
        </AppHeaderActions>
      </header>

      <section className="page-heading">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>User management</h1>
          <p>Manage who can access the shared budget. Public registration is disabled.</p>
        </div>
      </section>

      {parseUrlSearchParam(params?.error) ? (
        <div className="message message-error">{parseUrlSearchParam(params?.error)}</div>
      ) : null}
      {parseUrlSearchParam(params?.created) ? <div className="message">User created.</div> : null}
      {parseUrlSearchParam(params?.updated) ? <div className="message">User updated.</div> : null}

      <section className="section">
        <article className="card">
          <div className="card-header">
            <h2>Current users</h2>
            <CreateUserModal />
          </div>
          <table className="table responsive-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Role</th>
                <th>Created</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td data-label="Username">
                    <strong>{user.username}</strong>
                  </td>
                  <td data-label="Role">
                    <span className={`pill ${user.role === Role.SUPERUSER ? "" : "pill-muted"}`}>
                      {user.role === Role.SUPERUSER ? "Super user" : "User"}
                    </span>
                  </td>
                  <td data-label="Created">{user.createdAt.toLocaleDateString("en-NZ")}</td>
                  <td data-label="Edit">
                    <EditUserModal user={user} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      </section>
    </main>
  );
}
