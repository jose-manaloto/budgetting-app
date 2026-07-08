import { Role } from "@prisma/client";
import Link from "next/link";
import { notFound } from "next/navigation";
import { logoutAction, updateUserAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireSuperUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

type EditUserPageProps = {
  params: Promise<{
    userId: string;
  }>;
  searchParams?: Promise<{
    error?: string;
  }>;
};

export default async function EditUserPage({ params, searchParams }: EditUserPageProps) {
  const [{ userId }, currentUser, urlParams] = await Promise.all([params, requireSuperUser(), searchParams]);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      role: true
    }
  });

  if (!user) {
    notFound();
  }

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
          <h1>Edit user</h1>
          <p>Update account details for {user.username}. Leave password blank to keep the current password.</p>
        </div>
      </section>

      {urlParams?.error ? <div className="message message-error">{urlParams.error}</div> : null}

      <section className="section section-tight">
        <article className="card form-card">
          <form action={updateUserAction}>
            <input name="redirectTo" type="hidden" value={`/budget/users/${user.id}/edit`} />
            <input name="userId" type="hidden" value={user.id} />
            <label>
              Username
              <input name="username" autoComplete="off" defaultValue={user.username} required />
            </label>
            <label>
              New password
              <input name="password" type="password" minLength={8} placeholder="Leave blank to keep current password" />
            </label>
            <label>
              Role
              <select name="role" defaultValue={user.role}>
                <option value={Role.USER}>User</option>
                <option value={Role.SUPERUSER}>Super user</option>
              </select>
            </label>
            <div className="row-actions">
              <SubmitButton loadingText="Updating...">
                <Icon name="save" />
                Update user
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
