import { Role } from "@prisma/client";
import { AddTransactionForm } from "@/app/budget/AddTransactionForm";
import { Brand } from "@/app/Brand";
import { logoutAction } from "@/app/actions";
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
        <Brand href={`/budget/groups/${groupId}`} />
        <AppHeaderActions>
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
            <AddTransactionForm
              groupId={groupId}
              currentUserId={currentUser.id}
              defaultDate={getAucklandDateInputValue()}
              users={overview.users.map((user, index) => ({
                id: user.id,
                username: user.username,
                defaultPercentage: defaultSplit(index, overview.users.length)
              }))}
            />
          )}
        </article>
      </section>
    </main>
  );
}
