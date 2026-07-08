import { Role } from "@prisma/client";
import Link from "next/link";
import { createUserAction, logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireSuperUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

type NewUserPageProps = {
  searchParams?: Promise<{
    error?: string;
  }>;
};

export default async function NewUserPage({ searchParams }: NewUserPageProps) {
  const [currentUser, params] = await Promise.all([requireSuperUser(), searchParams]);

  return (
    <main className="app-shell">
      <header className="app-nav">
        <Link className="brand" href="/budget">
          Budgetting
        </Link>
        <AppHeaderActions>
          <span className="muted">Signed in as {currentUser.username}</span>
          <LoadingLink className="button button-secondary button-small" href="/budget/users">
            <Icon name="users" />
            Current users
          </LoadingLink>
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
          <h1>Add user</h1>
          <p>Create a user and set their initial password.</p>
        </div>
      </section>

      {params?.error ? <div className="message message-error">{params.error}</div> : null}

      <section className="section section-tight">
        <article className="card form-card">
          <form action={createUserAction}>
            <input name="redirectTo" type="hidden" value="/budget/users/new" />
            <label>
              Username
              <input name="username" autoComplete="off" required />
            </label>
            <label>
              Initial password
              <input name="password" type="password" minLength={8} required />
            </label>
            <label>
              Role
              <select name="role" defaultValue={Role.USER}>
                <option value={Role.USER}>User</option>
                <option value={Role.SUPERUSER}>Super user</option>
              </select>
            </label>
            <div className="row-actions">
              <SubmitButton loadingText="Creating...">
                <Icon name="add" />
                Create user
              </SubmitButton>
              <LoadingLink className="button button-secondary" href="/budget/users">
                <Icon name="cancel" />
                Cancel
              </LoadingLink>
            </div>
          </form>
        </article>
      </section>
    </main>
  );
}
