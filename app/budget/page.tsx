import { Role } from "@prisma/client";
import { logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Brand } from "@/app/Brand";
import { BudgetGroupsTable } from "@/app/budget/BudgetGroupsTable";
import { BudgetGroupsTabs } from "@/app/budget/BudgetGroupsTabs";
import { CreateGroupModal } from "@/app/budget/CreateGroupModal";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireUser } from "@/lib/auth";
import { formatCurrency, getBudgetGroupsForUser, getMonthlyOverviewForUser, isBudgetGroupArchived } from "@/lib/budget";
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
  const currentGroups = groups.filter((group) => !isBudgetGroupArchived(group.archivedAt));
  const archivedGroups = groups.filter((group) => isBudgetGroupArchived(group.archivedAt));

  return (
    <main className="app-shell">
      <header className="app-nav">
        <Brand href="/" />
        <AppHeaderActions>
          <LoadingLink className="button button-secondary button-small" href="/budget/connections">
            AI connections
          </LoadingLink>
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
            <BudgetGroupsTabs
              current={
                <BudgetGroupsTable
                  emptyMessage="No active budget groups."
                  groups={currentGroups}
                  variant="current"
                />
              }
              archived={
                <BudgetGroupsTable
                  emptyMessage="No archived budget groups."
                  groups={archivedGroups}
                  variant="archived"
                />
              }
            />
          )}
        </article>
      </section>
    </main>
  );
}
