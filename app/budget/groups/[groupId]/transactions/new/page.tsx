import { Role } from "@prisma/client";
import Link from "next/link";
import { createTransactionAction, logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireUser } from "@/lib/auth";
import { getAucklandDateInputValue, getBudgetOverview } from "@/lib/budget";

export const dynamic = "force-dynamic";

type NewGroupTransactionPageProps = {
  params: Promise<{
    groupId: string;
  }>;
  searchParams?: Promise<{
    error?: string;
  }>;
};

function defaultSplit(index: number, totalUsers: number) {
  if (totalUsers === 0) {
    return 0;
  }

  const base = Math.floor(100 / totalUsers);
  const remainder = 100 % totalUsers;
  return base + (index < remainder ? 1 : 0);
}

export default async function NewGroupTransactionPage({ params, searchParams }: NewGroupTransactionPageProps) {
  const [{ groupId }, currentUser, urlParams] = await Promise.all([params, requireUser(), searchParams]);
  const overview = await getBudgetOverview(groupId, currentUser);
  const canManageGroup = currentUser.role === Role.SUPERUSER;

  return (
    <main className="app-shell">
      <header className="app-nav">
        <Link className="brand" href={`/budget/groups/${groupId}`}>
          Budgetting
        </Link>
        <AppHeaderActions>
          <span className="muted">Signed in as {currentUser.username}</span>
          <LoadingLink className="button button-secondary button-small" href={`/budget/groups/${groupId}`}>
            <Icon name="back" />
            Group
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
          <p className="eyebrow">{overview.group.name}</p>
          <h1>Add transaction</h1>
          <p>Add a shared cost, choose who paid, and split it across group members by percentage.</p>
        </div>
      </section>

      {urlParams?.error ? <div className="message message-error">{urlParams.error}</div> : null}

      <section className="section section-tight">
        <article className="card form-card">
          {overview.users.length === 0 ? (
            <p className="muted">Add members before creating transactions.</p>
          ) : (
            <form action={createTransactionAction}>
              <input name="groupId" type="hidden" value={groupId} />
              <input name="redirectTo" type="hidden" value={`/budget/groups/${groupId}/transactions/new`} />
              <label>
                Description
                <input name="description" placeholder="Rent, power, groceries" required />
              </label>
              <label>
                Amount
                <input name="amount" inputMode="decimal" placeholder="120.50" required />
              </label>
              <label>
                Transaction date
                <input name="transactionDate" type="date" defaultValue={getAucklandDateInputValue()} required />
              </label>
              <label>
                Paid by
                <select name="paidByUserId" required defaultValue={currentUser.id}>
                  {overview.users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.username}
                    </option>
                  ))}
                </select>
              </label>
              <label className="checkbox-label">
                <input name="isPaid" type="checkbox" />
                Mark as paid
              </label>

              <div className="split-grid">
                <strong>Splits</strong>
                {overview.users.map((user, index) => (
                  <div className="split-row" key={user.id}>
                    <span>{user.username}</span>
                    <input name="splitUserId" type="hidden" value={user.id} />
                    <input
                      aria-label={`${user.username} percentage`}
                      name={`split-${user.id}`}
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      defaultValue={defaultSplit(index, overview.users.length)}
                      required
                    />
                  </div>
                ))}
              </div>

              <div className="row-actions">
                <SubmitButton loadingText="Adding...">
                  <Icon name="add" />
                  Add transaction
                </SubmitButton>
                <LoadingLink className="button button-secondary" href={`/budget/groups/${groupId}`}>
                  <Icon name="cancel" />
                  Cancel
                </LoadingLink>
              </div>
            </form>
          )}
        </article>
      </section>
    </main>
  );
}
