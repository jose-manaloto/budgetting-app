import { Role } from "@prisma/client";
import { Brand } from "@/app/Brand";
import { addBudgetGroupMemberAction, logoutAction, removeBudgetGroupMemberAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireSuperUser } from "@/lib/auth";
import { formatAucklandDate, getBudgetGroupMembers, isBudgetGroupArchived } from "@/lib/budget";
import { parseUrlSearchParam } from "@/lib/transaction-pagination";

export const dynamic = "force-dynamic";

type GroupMembersPageProps = {
  params: Promise<{
    groupId: string;
  }>;
  searchParams?: Promise<{
    error?: string;
    memberAdded?: string;
    memberRemoved?: string;
  }>;
};

export default async function GroupMembersPage({ params, searchParams }: GroupMembersPageProps) {
  const [{ groupId }, currentUser, urlParams] = await Promise.all([params, requireSuperUser(), searchParams]);
  const { group, members, availableUsers } = await getBudgetGroupMembers(groupId, currentUser);
  const isArchived = isBudgetGroupArchived(group.archivedAt);

  return (
    <main className="app-shell">
      <header className="app-nav">
        <Brand href={`/budget/groups/${groupId}`} />
        <AppHeaderActions>
          <LoadingLink className="button button-secondary button-small" href={`/budget/groups/${groupId}`}>
            <Icon name="back" />
            Group
          </LoadingLink>
          <LoadingLink className="button button-secondary button-small" href="/budget/users">
            <Icon name="users" />
            Global users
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
          <p className="eyebrow">Members</p>
          <h1>{group.name}</h1>
          <p>Choose which global users can participate in this budget group.</p>
          {isArchived && group.archivedAt ? (
            <p className="muted">Archived on {formatAucklandDate(group.archivedAt)}.</p>
          ) : null}
        </div>
      </section>

      {isArchived ? (
        <div className="message">This group is archived. Members cannot be added or removed.</div>
      ) : null}

      {parseUrlSearchParam(urlParams?.error) ? (
        <div className="message message-error">{parseUrlSearchParam(urlParams?.error)}</div>
      ) : null}
      {parseUrlSearchParam(urlParams?.memberAdded) ? <div className="message">Member added.</div> : null}
      {parseUrlSearchParam(urlParams?.memberRemoved) ? <div className="message">Member removed.</div> : null}

      <section className="grid-two section">
        <article className="card">
          <h2>Add member</h2>
          {availableUsers.length === 0 ? (
            <p className="muted">All global users are already members.</p>
          ) : isArchived ? (
            <p className="muted">Unarchive this group to add members.</p>
          ) : (
            <form action={addBudgetGroupMemberAction}>
              <input name="groupId" type="hidden" value={groupId} />
              <label>
                User
                <select name="userId" required>
                  {availableUsers.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.username}
                    </option>
                  ))}
                </select>
              </label>
              <SubmitButton loadingText="Adding...">
                <Icon name="add" />
                Add member
              </SubmitButton>
            </form>
          )}
        </article>

        <article className="card">
          <h2>Current members</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Global role</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td>{member.user.username}</td>
                  <td>
                    <span className={`pill ${member.user.role === Role.SUPERUSER ? "" : "pill-muted"}`}>
                      {member.user.role === Role.SUPERUSER ? "Super user" : "User"}
                    </span>
                  </td>
                  <td>
                    {isArchived ? (
                      <span className="muted">Archived</span>
                    ) : (
                      <form action={removeBudgetGroupMemberAction}>
                        <input name="groupId" type="hidden" value={groupId} />
                        <input name="userId" type="hidden" value={member.userId} />
                        <SubmitButton className="button button-secondary button-small" loadingText="Removing...">
                          Remove
                        </SubmitButton>
                      </form>
                    )}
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
