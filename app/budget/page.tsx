import { Role } from "@prisma/client";
import { logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Brand } from "@/app/Brand";
import { AddTransactionModal } from "@/app/budget/AddTransactionModal";
import { CreateGroupModal } from "@/app/budget/CreateGroupModal";
import { DeleteGroupForm } from "@/app/budget/DeleteGroupForm";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireUser } from "@/lib/auth";
import { defaultSplitPercentage, formatCurrency, getAucklandDateInputValue, getBudgetGroupsForUser, getMonthlyOverviewForUser } from "@/lib/budget";
import { prisma } from "@/lib/db";
import { parseUrlSearchParam } from "@/lib/transaction-pagination";

export const dynamic = "force-dynamic";

type BudgetPageProps = {
  searchParams?: Promise<{
    error?: string;
    groupDeleted?: string;
  }>;
};

export default async function BudgetPage({ searchParams }: BudgetPageProps) {
  const [currentUser, params] = await Promise.all([requireUser(), searchParams]);
  const canManageUsers = currentUser.role === Role.SUPERUSER;
  const [groups, monthlyOverview, users] = await Promise.all([
    getBudgetGroupsForUser(currentUser),
    getMonthlyOverviewForUser(currentUser),
    canManageUsers
      ? prisma.user.findMany({
          orderBy: [{ role: "desc" }, { username: "asc" }],
          select: {
            id: true,
            username: true,
            role: true
          }
        })
      : Promise.resolve([])
  ]);
  const showGroupNames = groups.length > 1;
  const defaultDate = getAucklandDateInputValue();

  return (
    <main className="app-shell">
      <header className="app-nav">
        <Brand href="/" />
        <AppHeaderActions>
          {canManageUsers ? (
            <>
              <CreateGroupModal
                currentUserId={currentUser.id}
                triggerClassName="button button-secondary button-small"
                triggerLabel="New group"
                users={users}
              />
              <LoadingLink className="button button-secondary button-small" href="/budget/users">
                <Icon name="users" />
                Manage users
              </LoadingLink>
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

      {parseUrlSearchParam(params?.error) ? (
        <div className="message message-error">{parseUrlSearchParam(params?.error)}</div>
      ) : null}
      {parseUrlSearchParam(params?.groupDeleted) ? <div className="message">Budget group deleted.</div> : null}

      <section className="section section-tight">
        <article className="hero-card month-widget" aria-label="This month summary">
          <div>
            <span>This month</span>
            <strong>{formatCurrency(monthlyOverview.totalCents)}</strong>
          </div>
          {monthlyOverview.transactions.length === 0 ? (
            <p className="muted month-widget-empty">No transactions this month yet.</p>
          ) : (
            <ul>
              {monthlyOverview.transactions.map((transaction) => (
                <li key={transaction.id}>
                  <span>
                    {transaction.description}
                    {showGroupNames ? <span className="muted"> · {transaction.group.name}</span> : null}
                  </span>
                  <strong>
                    {formatCurrency(transaction.shareCents)} · {transaction.isPaid ? "Paid" : "Unpaid"}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <section className="section">
        <article className="card">
          <div className="card-header">
            <h2>Budget groups</h2>
            {canManageUsers ? (
              <CreateGroupModal currentUserId={currentUser.id} triggerLabel="New" users={users} />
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
                {groups.map((group) => {
                  const transactionUsers = group.members.map((member, index) => ({
                    id: member.user.id,
                    username: member.user.username,
                    defaultPercentage: defaultSplitPercentage(index, group.members.length)
                  }));

                  return (
                  <tr key={group.id}>
                    <td data-label="Name">
                      <strong>{group.name}</strong>
                    </td>
                    <td data-label="Members">{group._count.members}</td>
                    <td data-label="Transactions">{group._count.transactions}</td>
                    <td data-label="Created by">{group.createdBy.username}</td>
                    <td data-label="Action">
                      <div className="row-actions">
                        <AddTransactionModal
                          currentUserId={currentUser.id}
                          defaultDate={defaultDate}
                          groupId={group.id}
                          groupName={group.name}
                          triggerClassName="button button-secondary button-small"
                          triggerLabel="Add"
                          users={transactionUsers}
                        />
                        <LoadingLink className="button button-secondary button-small" href={`/budget/groups/${group.id}`}>
                          <Icon name="dashboard" />
                          Open
                        </LoadingLink>
                        {canManageUsers ? (
                          <>
                            <LoadingLink
                              className="button button-secondary button-small"
                              href={`/budget/groups/${group.id}/members`}
                            >
                              <Icon name="users" />
                              Members
                            </LoadingLink>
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
                  );
                })}
              </tbody>
            </table>
          )}
        </article>
      </section>
    </main>
  );
}
