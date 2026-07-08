import { Role } from "@prisma/client";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { DeleteGroupForm } from "@/app/budget/DeleteGroupForm";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";
import { requireUser } from "@/lib/auth";
import { getBudgetGroupsForUser } from "@/lib/budget";

export const dynamic = "force-dynamic";

type BudgetPageProps = {
  searchParams?: Promise<{
    error?: string;
    groupDeleted?: string;
  }>;
};

export default async function BudgetPage({ searchParams }: BudgetPageProps) {
  const [currentUser, params] = await Promise.all([requireUser(), searchParams]);
  const groups = await getBudgetGroupsForUser(currentUser);
  const canManageUsers = currentUser.role === Role.SUPERUSER;

  if (!params?.error && !params?.groupDeleted && groups.length === 1) {
    redirect(`/budget/groups/${groups[0].id}`);
  }

  return (
    <main className="app-shell">
      <header className="app-nav">
        <Link className="brand" href="/">
          Budgetting
        </Link>
        <AppHeaderActions>
          <span className="muted">Signed in as {currentUser.username}</span>
          {canManageUsers ? (
            <>
              <Link className="button button-secondary button-small" href="/budget/groups/new">
                <Icon name="add" />
                New group
              </Link>
              <Link className="button button-secondary button-small" href="/budget/users">
                <Icon name="users" />
                Manage users
              </Link>
            </>
          ) : null}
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
          <h1>Hi {currentUser.username}!</h1>
          <p>Choose a budget group to view its members, transactions, and balances.</p>
        </div>
      </section>

      {params?.error ? <div className="message message-error">{params.error}</div> : null}
      {params?.groupDeleted ? <div className="message">Budget group deleted.</div> : null}

      <section className="section">
        <article className="card">
          <div className="card-header">
            <h2>Budget groups</h2>
            {canManageUsers ? (
              <Link className="button button-small" href="/budget/groups/new">
                <Icon name="add" />
                New group
              </Link>
            ) : null}
          </div>
          {groups.length === 0 ? (
            <p className="muted">No budget groups yet.</p>
          ) : (
            <table className="table responsive-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Members</th>
                  <th>Transactions</th>
                  <th>Created by</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <tr key={group.id}>
                    <td data-label="Name">
                      <strong>{group.name}</strong>
                    </td>
                    <td data-label="Members">{group._count.members}</td>
                    <td data-label="Transactions">{group._count.transactions}</td>
                    <td data-label="Created by">{group.createdBy.username}</td>
                    <td data-label="Action">
                      <div className="row-actions">
                        <Link className="button button-secondary button-small" href={`/budget/groups/${group.id}`}>
                          <Icon name="dashboard" />
                          Open
                        </Link>
                        {canManageUsers ? (
                          <>
                            <Link
                              className="button button-secondary button-small"
                              href={`/budget/groups/${group.id}/members`}
                            >
                              <Icon name="users" />
                              Members
                            </Link>
                            <DeleteGroupForm
                              groupId={group.id}
                              name={group.name}
                              transactionCount={group._count.transactions}
                            />
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </article>
      </section>
    </main>
  );
}
