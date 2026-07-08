import { Role } from "@prisma/client";
import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireSuperUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

type UsersPageProps = {
  searchParams?: Promise<{
    created?: string;
    error?: string;
    updated?: string;
  }>;
};

export default async function UsersPage({ searchParams }: UsersPageProps) {
  const [params, currentUser, users] = await Promise.all([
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
        <Link className="brand" href="/budget">
          Budgetting
        </Link>
        <AppHeaderActions>
          <span className="muted">Signed in as {currentUser.username}</span>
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

      {params?.error ? <div className="message message-error">{params.error}</div> : null}
      {params?.created ? <div className="message">User created.</div> : null}
      {params?.updated ? <div className="message">User updated.</div> : null}

      <section className="section">
        <article className="card">
          <div className="card-header">
            <h2>Current users</h2>
            <Link className="button button-small" href="/budget/users/new">
              <Icon name="add" />
              Add user
            </Link>
          </div>
          <table className="table">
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
                  <td>{user.username}</td>
                  <td>
                    <span className={`pill ${user.role === Role.SUPERUSER ? "" : "pill-muted"}`}>
                      {user.role === Role.SUPERUSER ? "Super user" : "User"}
                    </span>
                  </td>
                  <td>{user.createdAt.toLocaleDateString("en-NZ")}</td>
                  <td>
                    <LoadingLink className="button button-secondary button-small" href={`/budget/users/${user.id}/edit`}>
                      <Icon name="edit" />
                      Edit
                    </LoadingLink>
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
