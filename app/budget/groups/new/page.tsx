import Link from "next/link";
import { createBudgetGroupAction, logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireSuperUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

type NewGroupPageProps = {
  searchParams?: Promise<{
    error?: string;
  }>;
};

export default async function NewGroupPage({ searchParams }: NewGroupPageProps) {
  const [currentUser, params, users] = await Promise.all([
    requireSuperUser(),
    searchParams,
    prisma.user.findMany({
      orderBy: [{ role: "desc" }, { username: "asc" }],
      select: {
        id: true,
        username: true,
        role: true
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
            <Icon name="back" />
            Groups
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
          <p className="eyebrow">Shared budget</p>
          <h1>New group</h1>
          <p>Create a budget group and choose its initial members.</p>
        </div>
      </section>

      {params?.error ? <div className="message message-error">{params.error}</div> : null}

      <section className="section section-tight">
        <article className="card form-card">
          <form action={createBudgetGroupAction}>
            <label>
              Group name
              <input name="name" placeholder="Flat, Trip, Family" required />
            </label>

            <div className="split-grid">
              <strong>Initial members</strong>
              {users.map((user) => (
                <label className="checkbox-label" key={user.id}>
                  <input name="memberId" type="checkbox" value={user.id} defaultChecked={user.id === currentUser.id} />
                  {user.username}
                </label>
              ))}
            </div>

            <div className="row-actions">
              <SubmitButton loadingText="Creating...">
                <Icon name="add" />
                Create group
              </SubmitButton>
              <LoadingLink className="button button-secondary" href="/budget">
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
