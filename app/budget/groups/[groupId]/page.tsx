import { Role } from "@prisma/client";
import { logoutAction } from "@/app/actions";
import { AppHeaderActions } from "@/app/AppHeaderActions";
import { Brand } from "@/app/Brand";
import { AddTransactionModal } from "@/app/budget/AddTransactionModal";
import { AsbStatementImporter } from "@/app/budget/AsbStatementImporter";
import { EditGroupNameModal } from "@/app/budget/EditGroupNameModal";
import { EditTransactionModal } from "@/app/budget/EditTransactionModal";
import { TransactionDescriptionCell } from "@/app/budget/TransactionDescriptionCell";
import { UserSplitPill } from "@/app/budget/UserSplitPill";
import { DeleteTransactionForm } from "@/app/budget/DeleteTransactionForm";
import { GroupMobileTabs } from "@/app/budget/GroupMobileTabs";
import { SettlementList } from "@/app/budget/SettlementList";
import { SummaryMetricCard } from "@/app/budget/SummaryMetricCard";
import { DeleteGroupForm } from "@/app/budget/DeleteGroupForm";
import { ToggleGroupArchiveForm } from "@/app/budget/ToggleGroupArchiveForm";
import { TogglePaidForm } from "@/app/budget/TogglePaidForm";
import { ToggleTransactionPaidForm } from "@/app/budget/ToggleTransactionPaidForm";
import { TransactionPagination } from "@/app/budget/TransactionPagination";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import { SubmitButton } from "@/app/SubmitButton";
import { requireUser } from "@/lib/auth";
import { formatAucklandDate, formatCurrency, getAucklandDateInputValue, getBudgetOverview, centsToAmountInput, defaultSplitPercentage, isBudgetGroupArchived } from "@/lib/budget";
import { parseTransactionAmountSearch, parseTransactionDescriptionSearch, parseTransactionFilter, parseTransactionPage, parseTransactionPageLimit, parseUrlSearchParam } from "@/lib/transaction-pagination";
import { buildUserToneMap, getUserPillTone } from "@/lib/user-colors";

export const dynamic = "force-dynamic";

type GroupBudgetPageProps = {
  params: Promise<{
    groupId: string;
  }>;
  searchParams?: Promise<{
    created?: string | string[];
    createdGroup?: string | string[];
    deleted?: string | string[];
    archived?: string | string[];
    unarchived?: string | string[];
    error?: string | string[];
    imported?: string | string[];
    skipped?: string | string[];
    renamed?: string | string[];
    updated?: string | string[];
    page?: string | string[];
    limit?: string | string[];
    filter?: string | string[];
    description?: string | string[];
    amount?: string | string[];
  }>;
};

export default async function GroupBudgetPage({ params, searchParams }: GroupBudgetPageProps) {
  const [{ groupId }, currentUser, urlParams] = await Promise.all([params, requireUser(), searchParams]);
  const page = parseTransactionPage(urlParams?.page);
  const limit = parseTransactionPageLimit(urlParams?.limit);
  const filter = parseTransactionFilter(urlParams?.filter);
  const descriptionSearch = parseTransactionDescriptionSearch(urlParams?.description);
  const amountSearch = parseTransactionAmountSearch(urlParams?.amount);
  const overview = await getBudgetOverview(groupId, currentUser, {
    page,
    limit,
    filter,
    descriptionSearch,
    amountSearch
  });
  const canManageGroup = currentUser.role === Role.SUPERUSER;
  const isArchived = isBudgetGroupArchived(overview.group.archivedAt);
  const userToneById = buildUserToneMap(overview.users.map((user) => user.id));

  const transactionUsers = overview.users.map((user, index) => ({
    id: user.id,
    username: user.username,
    defaultPercentage: defaultSplitPercentage(index, overview.users.length)
  }));

  const membersPanel = (
    <>
      <SettlementList
        archivedAt={overview.group.archivedAt}
        groupId={groupId}
        settlements={overview.settlements}
        userToneById={userToneById}
      />
      <section className="stats-grid group-members-panel" aria-label="Current balances">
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
    </>
  );

  const transactionsPanel = (
    <section className="section group-transactions-panel">
      <article className="card">
        <div className="card-header">
          <h2>Transactions</h2>
          {!isArchived ? (
            <div className="row-actions">
              <AsbStatementImporter
                currentUserId={currentUser.id}
                groupId={groupId}
                groupName={overview.group.name}
                users={overview.users}
              />
              <AddTransactionModal
                currentUserId={currentUser.id}
                defaultDate={getAucklandDateInputValue()}
                groupId={groupId}
                groupName={overview.group.name}
                users={transactionUsers}
              />
            </div>
          ) : null}
        </div>
        <TransactionPagination
          amountSearch={overview.transactionPagination.amountSearch}
          descriptionSearch={overview.transactionPagination.descriptionSearch}
          groupId={groupId}
          filter={overview.transactionPagination.filter}
          limit={overview.transactionPagination.limit}
          page={overview.transactionPagination.page}
          total={overview.transactionPagination.total}
          totalPages={overview.transactionPagination.totalPages}
        />
        {overview.transactions.length > 0 ? (
          <table className="table transaction-table" id="transaction-list">
            <thead>
              <tr>
                <th>For</th>
                <th>Date</th>
                <th>Amount</th>
                <th>Paid by</th>
                <th>Splits</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {overview.transactions.map((transaction) => {
                const isUnpaid = transaction.splits.some((split) => !split.isPaid);
                const editUsers = overview.users.map((user) => ({
                  id: user.id,
                  username: user.username,
                  defaultPercentage: transaction.splits.find((split) => split.userId === user.id)?.percentage ?? 0
                }));

                return (
                <tr key={transaction.id}>
                  <td data-label="For">
                    <TransactionDescriptionCell
                      createdBy={transaction.createdBy.username}
                      description={transaction.description}
                      receiptItems={transaction.receiptItems}
                    />
                  </td>
                  <td data-label="Date">{formatAucklandDate(transaction.transactionDate)}</td>
                  <td data-label="Amount">{formatCurrency(transaction.amountCents)}</td>
                  <td data-label="Paid by">{transaction.paidBy.username}</td>
                  <td data-label="Splits">
                    <div className="split-list">
                      {transaction.splits.map((split) => (
                        <div className="split-line" key={split.id}>
                          <UserSplitPill tone={getUserPillTone(split.user.id, userToneById)}>
                            {split.user.username} · {formatCurrency(Math.round((transaction.amountCents * split.percentage) / 100))} · {split.percentage}%
                          </UserSplitPill>
                          <span className={`pill ${split.isPaid ? "" : "pill-muted"}`}>
                            {split.isPaid ? "Paid" : "Unpaid"}
                          </span>
                          {!isArchived ? (
                            <TogglePaidForm groupId={groupId} splitId={split.id} isPaid={split.isPaid} />
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </td>
                  <td data-label="Action">
                    {!isArchived ? (
                      <div className="row-actions">
                        <ToggleTransactionPaidForm
                          groupId={groupId}
                          transactionId={transaction.id}
                          allPaid={transaction.splits.every((split) => split.isPaid)}
                        />
                        {isUnpaid ? (
                          <>
                            <EditTransactionModal
                              currentUserId={currentUser.id}
                              description={transaction.description}
                              groupId={groupId}
                              groupName={overview.group.name}
                              transaction={{
                                id: transaction.id,
                                description: transaction.description,
                                receiptItems: transaction.receiptItems,
                                amount: centsToAmountInput(transaction.amountCents),
                                transactionDate: getAucklandDateInputValue(transaction.transactionDate),
                                paidByUserId: transaction.paidByUserId
                              }}
                              users={editUsers}
                            />
                            <span aria-hidden="true" className="row-actions-divider" />
                          </>
                        ) : null}
                        <DeleteTransactionForm
                          groupId={groupId}
                          transactionId={transaction.id}
                          description={transaction.description}
                        />
                      </div>
                    ) : (
                      <span className="muted">Archived</span>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
        <TransactionPagination
          amountSearch={overview.transactionPagination.amountSearch}
          descriptionSearch={overview.transactionPagination.descriptionSearch}
          groupId={groupId}
          filter={overview.transactionPagination.filter}
          limit={overview.transactionPagination.limit}
          page={overview.transactionPagination.page}
          placement="bottom"
          total={overview.transactionPagination.total}
          totalPages={overview.transactionPagination.totalPages}
        />
      </article>
    </section>
  );

  return (
    <main className="app-shell">
      <header className="app-nav">
        <Brand href="/budget" />
        <AppHeaderActions>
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
          {isArchived && overview.group.archivedAt ? (
            <p className="muted">Archived on {formatAucklandDate(overview.group.archivedAt)}.</p>
          ) : null}
        </div>
        {canManageGroup ? (
          <div className="row-actions page-heading-actions">
            <EditGroupNameModal groupId={groupId} groupName={overview.group.name} />
            <ToggleGroupArchiveForm groupId={groupId} archivedAt={overview.group.archivedAt} />
            <DeleteGroupForm
              groupId={groupId}
              name={overview.group.name}
              transactionCount={overview.transactionPagination.total}
            />
          </div>
        ) : null}
      </section>

      {parseUrlSearchParam(urlParams?.error) ? (
        <div className="message message-error">{parseUrlSearchParam(urlParams?.error)}</div>
      ) : null}
      {parseUrlSearchParam(urlParams?.created) ? <div className="message">Transaction added.</div> : null}
      {parseUrlSearchParam(urlParams?.imported) ? (
        <div className="message">
          Imported {parseUrlSearchParam(urlParams?.imported)} statement charges.
          {parseUrlSearchParam(urlParams?.skipped) ? ` Skipped ${parseUrlSearchParam(urlParams?.skipped)} existing matches.` : ""}
        </div>
      ) : null}
      {parseUrlSearchParam(urlParams?.updated) ? <div className="message">Transaction updated.</div> : null}
      {parseUrlSearchParam(urlParams?.renamed) ? <div className="message">Group name updated.</div> : null}
      {parseUrlSearchParam(urlParams?.createdGroup) ? <div className="message">Budget group created.</div> : null}
      {parseUrlSearchParam(urlParams?.deleted) ? <div className="message">Transaction deleted.</div> : null}
      {parseUrlSearchParam(urlParams?.archived) ? <div className="message">Group archived.</div> : null}
      {parseUrlSearchParam(urlParams?.unarchived) ? <div className="message">Group unarchived.</div> : null}
      {isArchived ? (
        <div className="message">This group is archived. Transactions cannot be added or changed.</div>
      ) : null}

      <section className="group-summary-widget">
        <SummaryMetricCard
          archivedAt={overview.group.archivedAt}
          groupId={groupId}
          leftLabel="Total spend"
          leftValue={formatCurrency(overview.userSummary.totalSpendCents)}
          rightLabel="Total owing"
          rightValue={formatCurrency(overview.userSummary.totalOwingCents)}
          settlements={overview.settlements}
          userToneById={userToneById}
        />
      </section>

      <GroupMobileTabs members={membersPanel} transactions={transactionsPanel} />
    </main>
  );
}
