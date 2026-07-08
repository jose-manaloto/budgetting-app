import { Role } from "@prisma/client";
import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { DeleteTransactionForm } from "@/app/budget/DeleteTransactionForm";
import { TogglePaidForm } from "@/app/budget/TogglePaidForm";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireUser } from "@/lib/auth";
import { formatAucklandDate, formatCurrency, getBudgetOverview } from "@/lib/budget";

export const dynamic = "force-dynamic";

type GroupBudgetPageProps = {
  params: Promise<{
    groupId: string;
  }>;
  searchParams?: Promise<{
    created?: string;
    createdGroup?: string;
    deleted?: string;
    error?: string;
  }>;
};

export default async function GroupBudgetPage({ params, searchParams }: GroupBudgetPageProps) {
  const [{ groupId }, currentUser, urlParams] = await Promise.all([params, requireUser(), searchParams]);
  const overview = await getBudgetOverview(groupId, currentUser);
  const canManageGroup = currentUser.role === Role.SUPERUSER;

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
          {canManageGroup ? (
            <LoadingLink className="button button-secondary button-small" href={`/budget/groups/${groupId}/members`}>
              <Icon name="users" />
              Members
            </LoadingLink>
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
          <h1>{overview.group.name}</h1>
          <p>Track paid and unpaid shared costs for this budget group.</p>
        </div>
      </section>

      {urlParams?.error ? <div className="message message-error">{urlParams.error}</div> : null}
      {urlParams?.created ? <div className="message">Transaction added.</div> : null}
      {urlParams?.createdGroup ? <div className="message">Budget group created.</div> : null}
      {urlParams?.deleted ? <div className="message">Transaction deleted.</div> : null}

      <section className="stats-grid" aria-label="Current balances">
        {overview.balances.map(({ user, paidCents, owedCents, balanceCents }) => (
          <article className="stat" key={user.id}>
            <p className="eyebrow">{user.role === Role.SUPERUSER ? "Admin" : "User"}</p>
            <h2>{user.username}</h2>
            <p className={balanceCents >= 0 ? "balance-positive" : "balance-negative"}>
              {formatCurrency(balanceCents)}
            </p>
            <p className="muted">
              Paid {formatCurrency(paidCents)} · Owes {formatCurrency(owedCents)}
            </p>
          </article>
        ))}
      </section>

      <section className="section">
        <article className="card">
          <div className="card-header">
            <h2>Transactions</h2>
            <Link className="button button-small" href={`/budget/groups/${groupId}/transactions/new`}>
              <Icon name="add" />
              Add
            </Link>
          </div>
          {overview.transactions.length === 0 ? (
            <p className="muted">No transactions yet.</p>
          ) : (
            <table className="table transaction-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Paid by</th>
                  <th>Status</th>
                  <th>Splits</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {overview.transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td data-label="Description">
                      <strong>{transaction.description}</strong>
                      <br />
                      <span className="muted">Created by {transaction.createdBy.username}</span>
                    </td>
                    <td data-label="Date">{formatAucklandDate(transaction.transactionDate)}</td>
                    <td data-label="Amount">{formatCurrency(transaction.amountCents)}</td>
                    <td data-label="Paid by">{transaction.paidBy.username}</td>
                    <td data-label="Status">
                      <span className={`pill ${transaction.isPaid ? "" : "pill-muted"}`}>
                        {transaction.isPaid ? "Paid" : "Unpaid"}
                      </span>
                    </td>
                    <td data-label="Splits">
                      {transaction.splits.map((split) => (
                        <div key={split.id}>
                          {split.user.username}: {split.percentage}%
                        </div>
                      ))}
                    </td>
                    <td data-label="Action">
                      <div className="row-actions">
                        <TogglePaidForm groupId={groupId} transactionId={transaction.id} isPaid={transaction.isPaid} />
                        <DeleteTransactionForm
                          groupId={groupId}
                          transactionId={transaction.id}
                          description={transaction.description}
                        />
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
