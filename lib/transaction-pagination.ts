export const transactionPageLimits = [5, 10] as const;
export type TransactionPageLimit = (typeof transactionPageLimits)[number];
export const defaultTransactionPageLimit: TransactionPageLimit = 5;

export const transactionFilters = ["all", "unpaid", "paid"] as const;
export type TransactionFilter = (typeof transactionFilters)[number];
export const defaultTransactionFilter: TransactionFilter = "all";

export function parseTransactionPageLimit(value: string | undefined): TransactionPageLimit {
  const parsed = Number(value);

  if (parsed === 5 || parsed === 10) {
    return parsed;
  }

  return defaultTransactionPageLimit;
}

export function parseTransactionPage(value: string | undefined) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return 1;
  }

  return parsed;
}

export function parseTransactionFilter(value: string | undefined): TransactionFilter {
  if (value === "unpaid" || value === "paid") {
    return value;
  }

  return defaultTransactionFilter;
}

export function buildGroupBudgetHref(
  groupId: string,
  options: { page?: number; limit?: TransactionPageLimit; filter?: TransactionFilter } = {}
) {
  const page = options.page ?? 1;
  const limit = options.limit ?? defaultTransactionPageLimit;
  const filter = options.filter ?? defaultTransactionFilter;
  const params = new URLSearchParams();

  if (limit !== defaultTransactionPageLimit) {
    params.set("limit", String(limit));
  }

  if (filter !== defaultTransactionFilter) {
    params.set("filter", filter);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();
  return query ? `/budget/groups/${groupId}?${query}` : `/budget/groups/${groupId}`;
}
