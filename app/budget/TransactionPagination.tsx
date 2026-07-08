"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import {
  buildGroupBudgetHref,
  transactionPageLimits,
  type TransactionFilter,
  type TransactionPageLimit
} from "@/lib/transaction-pagination";

type TransactionPaginationProps = {
  groupId: string;
  page: number;
  limit: TransactionPageLimit;
  filter: TransactionFilter;
  total: number;
  totalPages: number;
};

export function TransactionPagination({
  groupId,
  page,
  limit,
  filter,
  total,
  totalPages
}: TransactionPaginationProps) {
  const router = useRouter();
  const listOptions = { limit, filter };

  function onLimitChange(nextLimit: TransactionPageLimit) {
    if (nextLimit === limit) {
      return;
    }

    router.push(buildGroupBudgetHref(groupId, { ...listOptions, limit: nextLimit, page: 1 }));
  }

  function onFilterChange(nextFilter: TransactionFilter) {
    if (nextFilter === filter) {
      return;
    }

    router.push(buildGroupBudgetHref(groupId, { ...listOptions, filter: nextFilter, page: 1 }));
  }

  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, total);
  const filterLabel = filter === "unpaid" ? "unpaid" : filter === "paid" ? "paid" : "";
  const emptyMessage =
    filter === "unpaid" ? "No unpaid transactions" : filter === "paid" ? "No paid transactions" : "No transactions";

  return (
    <div className="transaction-pagination">
      <p className="muted transaction-pagination-summary">
        {total === 0
          ? emptyMessage
          : `Showing ${rangeStart}–${rangeEnd} of ${total}${filterLabel ? ` ${filterLabel}` : ""}`}
      </p>
      <div className="transaction-pagination-controls">
        <label className="transaction-limit">
          <span className="muted">Show</span>
          <select value={limit} onChange={(event) => onLimitChange(Number(event.target.value) as TransactionPageLimit)}>
            {transactionPageLimits.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="transaction-limit">
          <span className="muted">View</span>
          <select value={filter} onChange={(event) => onFilterChange(event.target.value as TransactionFilter)}>
            <option value="all">All</option>
            <option value="unpaid">Unpaid only</option>
            <option value="paid">Paid only</option>
          </select>
        </label>
        {totalPages > 1 ? (
          <div className="transaction-page-nav">
            {page <= 1 ? (
              <span className="button button-secondary button-small" aria-disabled="true">
                <Icon name="back" />
                Previous
              </span>
            ) : (
              <LoadingLink
                className="button button-secondary button-small"
                href={buildGroupBudgetHref(groupId, { ...listOptions, page: page - 1 })}
              >
                <Icon name="back" />
                Previous
              </LoadingLink>
            )}
            <span className="transaction-page-status muted">
              Page {page} of {totalPages}
            </span>
            {page >= totalPages ? (
              <span className="button button-secondary button-small" aria-disabled="true">
                Next
              </span>
            ) : (
              <LoadingLink
                className="button button-secondary button-small"
                href={buildGroupBudgetHref(groupId, { ...listOptions, page: page + 1 })}
              >
                Next
              </LoadingLink>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
