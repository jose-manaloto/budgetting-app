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

export type PaginationPageItem = number | "ellipsis";

export function getPaginationPages(currentPage: number, totalPages: number): PaginationPageItem[] {
  if (totalPages <= 1) {
    return [];
  }

  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, totalPages, currentPage, currentPage - 1, currentPage + 1]);
  const sortedPages = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((left, right) => left - right);
  const items: PaginationPageItem[] = [];

  for (let index = 0; index < sortedPages.length; index += 1) {
    const page = sortedPages[index];
    const previousPage = sortedPages[index - 1];

    if (index > 0 && page - previousPage > 1) {
      items.push("ellipsis");
    }

    items.push(page);
  }

  return items;
}
