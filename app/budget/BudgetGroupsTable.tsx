import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { formatAucklandDate } from "@/lib/budget";
import type { getBudgetGroupsForUser } from "@/lib/budget";

type BudgetGroup = Awaited<ReturnType<typeof getBudgetGroupsForUser>>[number];

type BudgetGroupsTableProps = {
  emptyMessage: string;
  groups: BudgetGroup[];
  variant: "archived" | "current";
};

export function BudgetGroupsTable({ emptyMessage, groups, variant }: BudgetGroupsTableProps) {
  if (groups.length === 0) {
    return <p className="muted">{emptyMessage}</p>;
  }

  return (
    <table className="table responsive-table">
      <thead>
        <tr>
          <th>Name</th>
          {variant === "archived" ? <th>Archived</th> : null}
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
            {variant === "archived" ? (
              <td data-label="Archived">
                {group.archivedAt ? formatAucklandDate(group.archivedAt) : "—"}
              </td>
            ) : null}
            <td data-label="Members">{group._count.members}</td>
            <td data-label="Transactions">{group._count.transactions}</td>
            <td data-label="Created by">{group.createdBy.username}</td>
            <td data-label="Action">
              <LoadingLink className="button button-secondary button-small" href={`/budget/groups/${group.id}`}>
                <Icon name="view" />
                View
              </LoadingLink>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
