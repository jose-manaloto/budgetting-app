export const transactionPageLimits = [5, 10] as const;
export type TransactionPageLimit = (typeof transactionPageLimits)[number];
export const defaultTransactionPageLimit: TransactionPageLimit = 5;

export const transactionFilters = ["all", "unpaid", "paid"] as const;
export type TransactionFilter = (typeof transactionFilters)[number];
export const defaultTransactionFilter: TransactionFilter = "all";

export type SearchParamValue = string | string[] | undefined;

export function parseUrlSearchParam(value: SearchParamValue) {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

export function parseTransactionPageLimit(value: SearchParamValue): TransactionPageLimit {
  const parsed = Number(parseUrlSearchParam(value));

  if (parsed === 5 || parsed === 10) {
    return parsed;
  }

  return defaultTransactionPageLimit;
}

export function parseTransactionPage(value: SearchParamValue) {
  const parsed = Number(parseUrlSearchParam(value));

  if (!Number.isInteger(parsed) || parsed < 1) {
    return 1;
  }

  return parsed;
}

export function parseTransactionFilter(value: SearchParamValue): TransactionFilter {
  const normalized = parseUrlSearchParam(value);

  if (normalized === "unpaid" || normalized === "paid") {
    return normalized;
  }

  return defaultTransactionFilter;
}

export function parseTransactionDescriptionSearch(value: SearchParamValue) {
  return parseUrlSearchParam(value);
}

export function parseTransactionAmountSearch(value: SearchParamValue) {
  return parseUrlSearchParam(value);
}

type GroupBudgetHrefOptions = {
  page?: number;
  limit?: TransactionPageLimit;
  filter?: TransactionFilter;
  description?: string;
  amount?: string;
};

export function buildGroupBudgetHref(groupId: string, options: GroupBudgetHrefOptions = {}) {
  const page = options.page ?? 1;
  const limit = options.limit ?? defaultTransactionPageLimit;
  const filter = options.filter ?? defaultTransactionFilter;
  const description = options.description?.trim() ?? "";
  const amount = options.amount?.trim() ?? "";
  const params = new URLSearchParams();

  if (limit !== defaultTransactionPageLimit) {
    params.set("limit", String(limit));
  }

  if (filter !== defaultTransactionFilter) {
    params.set("filter", filter);
  }

  if (description) {
    params.set("description", description);
  }

  if (amount) {
    params.set("amount", amount);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();
  return query ? `/budget/groups/${groupId}?${query}` : `/budget/groups/${groupId}`;
}

export function getPaginationPages(currentPage: number, totalPages: number): number[] {
  if (totalPages <= 1) {
    return [];
  }

  const pages = new Set<number>();

  for (const candidate of [currentPage - 1, currentPage, currentPage + 1]) {
    if (candidate >= 1 && candidate <= totalPages) {
      pages.add(candidate);
    }
  }

  return [...pages].sort((left, right) => left - right);
}
