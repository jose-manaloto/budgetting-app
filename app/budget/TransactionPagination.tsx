"use client";

import { type FormEvent, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/app/icons";
import { LoadingLink } from "@/app/LoadingLink";
import {
  buildGroupBudgetHref,
  getPaginationPages,
  transactionPageLimits,
  type TransactionFilter,
  type TransactionPageLimit
} from "@/lib/transaction-pagination";

type TransactionPaginationProps = {
  groupId: string;
  page: number;
  limit: TransactionPageLimit;
  filter: TransactionFilter;
  descriptionSearch: string;
  amountSearch: string;
  total: number;
  totalPages: number;
  placement?: "top" | "bottom";
};

export function TransactionPagination({
  groupId,
  page,
  limit,
  filter,
  descriptionSearch,
  amountSearch,
  total,
  totalPages,
  placement = "top"
}: TransactionPaginationProps) {
  const router = useRouter();
  const hasMountedRef = useRef(false);
  const listOptions = { limit, filter, description: descriptionSearch, amount: amountSearch };
  const hasSearch = Boolean(descriptionSearch || amountSearch);
  const listStateKey = `${page}|${limit}|${filter}|${descriptionSearch}|${amountSearch}`;

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    document.getElementById("transaction-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [listStateKey]);

  function navigateToList(href: string) {
    router.push(href, { scroll: false });
  }

  function onLimitChange(nextLimit: TransactionPageLimit) {
    if (nextLimit === limit) {
      return;
    }

    navigateToList(buildGroupBudgetHref(groupId, { ...listOptions, limit: nextLimit, page: 1 }));
  }

  function onFilterChange(nextFilter: TransactionFilter) {
    if (nextFilter === filter) {
      return;
    }

    navigateToList(buildGroupBudgetHref(groupId, { ...listOptions, filter: nextFilter, page: 1 }));
  }

  function onSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const description = String(formData.get("description") ?? "").trim();
    const amount = String(formData.get("amount") ?? "").trim();

    navigateToList(
      buildGroupBudgetHref(groupId, {
        ...listOptions,
        description,
        amount,
        page: 1
      })
    );
  }

  function onClearSearch() {
    navigateToList(
      buildGroupBudgetHref(groupId, {
        limit,
        filter,
        page: 1
      })
    );
  }

  const rangeStart = total === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, total);
  const paginationPages = getPaginationPages(page, totalPages);
  const filterLabel = filter === "unpaid" ? "unpaid" : filter === "paid" ? "paid" : "";
  const emptyMessage = hasSearch
    ? "No transactions match your search"
    : filter === "unpaid"
      ? "No unpaid transactions"
      : filter === "paid"
        ? "No paid transactions"
        : "No transactions";

  return (
    <div className={`transaction-pagination ${placement === "bottom" ? "transaction-pagination-bottom" : ""}`.trim()}>
      {placement === "top" ? (
        <form
          className="transaction-search"
          key={`${descriptionSearch}|${amountSearch}`}
          onSubmit={onSearchSubmit}
        >
          <label className="transaction-search-field">
            <span className="muted">For</span>
            <input
              name="description"
              placeholder="Search description or receipt items"
              type="search"
              defaultValue={descriptionSearch}
            />
          </label>
          <label className="transaction-search-field">
            <span className="muted">Amount</span>
            <input
              name="amount"
              inputMode="decimal"
              placeholder="120.50"
              defaultValue={amountSearch}
            />
          </label>
          <button className="button button-secondary button-small" type="submit">
            Search
          </button>
          {hasSearch ? (
            <button className="button button-secondary button-small" type="button" onClick={onClearSearch}>
              <Icon name="cancel" />
              Clear
            </button>
          ) : null}
        </form>
      ) : null}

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
              <span
                className="transaction-page-number transaction-page-arrow is-disabled"
                aria-disabled="true"
                aria-label="Previous page"
              >
                <Icon name="back" />
              </span>
            ) : (
              <LoadingLink
                aria-label="Previous page"
                className="transaction-page-number transaction-page-arrow"
                href={buildGroupBudgetHref(groupId, { ...listOptions, page: page - 1 })}
                scroll={false}
              >
                <Icon name="back" />
              </LoadingLink>
            )}
            <div className="transaction-page-numbers" aria-label="Transaction pages">
              {paginationPages.map((item) =>
                item === page ? (
                  <span
                    className="transaction-page-number is-active"
                    key={item}
                    aria-current="page"
                  >
                    {item}
                  </span>
                ) : (
                  <LoadingLink
                    className="transaction-page-number"
                    href={buildGroupBudgetHref(groupId, { ...listOptions, page: item })}
                    key={item}
                    scroll={false}
                  >
                    {item}
                  </LoadingLink>
                )
              )}
            </div>
            {page >= totalPages ? (
              <span
                className="transaction-page-number transaction-page-arrow is-disabled"
                aria-disabled="true"
                aria-label="Next page"
              >
                <Icon name="forward" />
              </span>
            ) : (
              <LoadingLink
                aria-label="Next page"
                className="transaction-page-number transaction-page-arrow"
                href={buildGroupBudgetHref(groupId, { ...listOptions, page: page + 1 })}
                scroll={false}
              >
                <Icon name="forward" />
              </LoadingLink>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
