import { Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  defaultTransactionPageLimit,
  parseTransactionAmountSearch,
  parseTransactionDescriptionSearch,
  type TransactionFilter,
  type TransactionPageLimit
} from "@/lib/transaction-pagination";
import { formatReceiptItems } from "@/lib/receipt-ocr";
import { simplifyDebts } from "@/lib/settle-debts";
import { isBudgetGroupArchived } from "@/lib/budget-group";

export { isBudgetGroupArchived };

type BudgetActor = {
  id: string;
  role: Role;
};

export class BudgetError extends Error {}

const aucklandTimeZone = "Pacific/Auckland";

export type SplitInput = {
  userId: string;
  percentage: number;
};

function transactionFilterWhere(groupId: string, filter: TransactionFilter) {
  if (filter === "unpaid") {
    return {
      groupId,
      splits: {
        some: {
          isPaid: false
        }
      }
    };
  }

  if (filter === "paid") {
    return {
      groupId,
      splits: {
        every: {
          isPaid: true
        }
      }
    };
  }

  return { groupId };
}

function parseAmountSearchToCents(value: string) {
  const normalized = value.trim().replace(/^NZ\$/i, "").replace(/^\$/, "").replace(/,/g, "");

  if (!normalized) {
    return null;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [dollars, cents = ""] = normalized.split(".");
  return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
}

function buildTransactionWhere(
  groupId: string,
  filter: TransactionFilter,
  descriptionSearch: string,
  amountSearch: string
) {
  const clauses: Record<string, unknown>[] = [transactionFilterWhere(groupId, filter)];

  if (descriptionSearch) {
    clauses.push({
      OR: [
        { description: { contains: descriptionSearch, mode: "insensitive" } },
        {
          AND: [
            { receiptItems: { not: null } },
            { receiptItems: { contains: descriptionSearch, mode: "insensitive" } }
          ]
        }
      ]
    });
  }

  const amountCents = parseAmountSearchToCents(amountSearch);
  if (amountCents !== null) {
    clauses.push({ amountCents });
  }

  if (clauses.length === 1) {
    return clauses[0];
  }

  return { AND: clauses };
}

export function dollarsToCents(amount: string) {
  const normalized = amount.trim();

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new BudgetError("Enter a valid amount with up to two decimal places.");
  }

  const [dollars, cents = ""] = normalized.split(".");
  return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
}

export function formatCurrency(cents: number) {
  return new Intl.NumberFormat("en-NZ", {
    style: "currency",
    currency: "NZD"
  }).format(cents / 100);
}

export function centsToAmountInput(cents: number) {
  return (cents / 100).toFixed(2);
}

export function defaultSplitPercentage(index: number, totalUsers: number) {
  if (totalUsers === 0) {
    return 0;
  }

  const base = Math.floor(100 / totalUsers);
  const remainder = 100 % totalUsers;
  return base + (index < remainder ? 1 : 0);
}

export function getAucklandDateInputValue(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: aucklandTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

export function parseAucklandDateInput(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());

  if (!match) {
    throw new BudgetError("Enter a valid transaction date.");
  }

  const [, year, month, day] = match;
  const utcNoon = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12));
  const parts = new Intl.DateTimeFormat("en-NZ", {
    timeZone: aucklandTimeZone,
    timeZoneName: "shortOffset"
  }).formatToParts(utcNoon);
  const offset = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT+0";
  const offsetMatch = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(offset);

  if (!offsetMatch) {
    throw new BudgetError("Could not resolve Auckland timezone offset.");
  }

  const [, sign, hours, minutes = "0"] = offsetMatch;
  const offsetMinutes = (Number(hours) * 60 + Number(minutes)) * (sign === "+" ? 1 : -1);

  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)) - offsetMinutes * 60 * 1000);
}

export function formatAucklandDate(date: Date) {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: aucklandTimeZone,
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
}

export function getAucklandMonthBounds(reference = new Date()) {
  const parts = new Intl.DateTimeFormat("en-NZ", {
    timeZone: aucklandTimeZone,
    year: "numeric",
    month: "numeric"
  }).formatToParts(reference);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const nextMonth = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };

  return {
    start: parseAucklandDateInput(`${year}-${String(month).padStart(2, "0")}-01`),
    end: parseAucklandDateInput(`${nextMonth.year}-${String(nextMonth.month).padStart(2, "0")}-01`)
  };
}

function accessibleGroupsFilter(user: BudgetActor) {
  return user.role === Role.SUPERUSER
    ? {}
    : {
        group: {
          members: {
            some: {
              userId: user.id
            }
          }
        }
      };
}

export async function getMonthlyOverviewForUser(user: BudgetActor) {
  const { start, end } = getAucklandMonthBounds();
  const where = {
    ...accessibleGroupsFilter(user),
    transactionDate: {
      gte: start,
      lt: end
    },
    splits: {
      some: {
        userId: user.id
      }
    }
  };

  const transactions = await prisma.transaction.findMany({
    where,
    orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      description: true,
      amountCents: true,
      group: {
        select: {
          name: true
        }
      },
      splits: {
        where: { userId: user.id },
        select: { percentage: true, isPaid: true }
      }
    }
  });

  const withShares = transactions.map((transaction) => ({
    id: transaction.id,
    description: transaction.description,
    isPaid: transaction.splits[0]?.isPaid ?? false,
    group: transaction.group,
    shareCents: Math.round((transaction.amountCents * (transaction.splits[0]?.percentage ?? 0)) / 100)
  }));

  return {
    totalCents: withShares.reduce((sum, transaction) => sum + transaction.shareCents, 0),
    transactions: withShares.slice(0, 5)
  };
}

export function isEvenSplit(splits: { percentage: number }[]) {
  if (splits.length === 0) {
    return false;
  }

  const percentage = splits[0].percentage;
  return splits.every((split) => split.percentage === percentage);
}

export function validateSplits(splits: SplitInput[]) {
  if (splits.length === 0) {
    throw new BudgetError("Add at least one split.");
  }

  const seen = new Set<string>();
  const total = splits.reduce((sum, split) => {
    if (seen.has(split.userId)) {
      throw new BudgetError("Each user can only appear once per split.");
    }

    if (!Number.isInteger(split.percentage) || split.percentage < 0 || split.percentage > 100) {
      throw new BudgetError("Split percentages must be whole numbers from 0 to 100.");
    }

    seen.add(split.userId);
    return sum + split.percentage;
  }, 0);

  if (total !== 100) {
    throw new BudgetError("Split percentages must total 100%.");
  }
}

function splitIsPaidForUser({
  userId,
  paidByUserId,
  previousIsPaid = false,
  previousPaidByUserId
}: {
  userId: string;
  paidByUserId: string;
  previousIsPaid?: boolean;
  previousPaidByUserId?: string;
}) {
  if (userId === paidByUserId) {
    return true;
  }

  if (previousPaidByUserId && userId === previousPaidByUserId && previousPaidByUserId !== paidByUserId) {
    return false;
  }

  return previousIsPaid;
}

export async function getBudgetGroupsForUser(user: BudgetActor) {
  return prisma.budgetGroup.findMany({
    where:
      user.role === Role.SUPERUSER
        ? undefined
        : {
            members: {
              some: {
                userId: user.id
              }
            }
          },
    orderBy: { name: "asc" },
    include: {
      createdBy: {
        select: {
          id: true,
          username: true
        }
      },
      members: {
        orderBy: [{ user: { role: "desc" } }, { user: { username: "asc" } }],
        include: {
          user: {
            select: {
              id: true,
              username: true
            }
          }
        }
      },
      _count: {
        select: {
          members: true,
          transactions: true
        }
      }
    }
  });
}

export async function findBudgetGroupForUser(groupId: string, user: BudgetActor) {
  return prisma.budgetGroup.findFirst({
    where:
      user.role === Role.SUPERUSER
        ? { id: groupId }
        : {
            id: groupId,
            members: {
              some: {
                userId: user.id
              }
            }
          },
    select: {
      id: true,
      name: true,
      archivedAt: true,
      createdByUserId: true
    }
  });
}

export async function requireBudgetGroupAccess(groupId: string, user: BudgetActor) {
  const group = await findBudgetGroupForUser(groupId, user);

  if (!group) {
    redirect(`/budget?error=${encodeURIComponent("You do not have access to this budget group.")}`);
  }

  return group;
}

export async function requireBudgetGroupNotArchived(groupId: string, user: BudgetActor) {
  const group = await requireBudgetGroupAccess(groupId, user);

  if (isBudgetGroupArchived(group.archivedAt)) {
    throw new BudgetError("This budget group is archived.");
  }

  return group;
}

export async function setBudgetGroupArchivedState(groupId: string, shouldArchive: boolean, actor: BudgetActor) {
  if (actor.role !== Role.SUPERUSER) {
    throw new BudgetError("Only admins can archive or unarchive budget groups.");
  }

  await requireBudgetGroupAccess(groupId, actor);

  return prisma.budgetGroup.update({
    where: { id: groupId },
    data: { archivedAt: shouldArchive ? new Date() : null }
  });
}

export async function getBudgetOverview(
  groupId: string,
  user: BudgetActor,
  options: {
    page?: number;
    limit?: TransactionPageLimit;
    filter?: TransactionFilter;
    descriptionSearch?: string;
    amountSearch?: string;
  } = {}
) {
  const group = await requireBudgetGroupAccess(groupId, user);
  const requestedPage = options.page ?? 1;
  const limit = options.limit ?? defaultTransactionPageLimit;
  const filter = options.filter ?? "all";
  const descriptionSearch = parseTransactionDescriptionSearch(options.descriptionSearch);
  const amountSearch = parseTransactionAmountSearch(options.amountSearch);
  const transactionWhere = buildTransactionWhere(groupId, filter, descriptionSearch, amountSearch);
  const transactionCount = await prisma.transaction.count({ where: transactionWhere });
  const totalPages = Math.max(1, Math.ceil(transactionCount / limit));
  const page = Math.min(requestedPage, totalPages);
  const skip = (page - 1) * limit;

  const [members, unpaidTransactions, transactions, userSplits] = await Promise.all([
    prisma.budgetGroupMember.findMany({
      where: { groupId },
      orderBy: [
        {
          user: {
            role: "desc"
          }
        },
        {
          user: {
            username: "asc"
          }
        }
      ],
      include: {
        user: {
          select: {
            id: true,
            username: true,
            role: true
          }
        }
      }
    }),
    prisma.transaction.findMany({
      where: {
        groupId,
        splits: {
          some: {
            isPaid: false
          }
        }
      },
      select: {
        amountCents: true,
        paidByUserId: true,
        splits: {
          select: {
            userId: true,
            percentage: true,
            isPaid: true
          }
        }
      }
    }),
    prisma.transaction.findMany({
      where: transactionWhere,
      orderBy: [{ transactionDate: "asc" }, { createdAt: "asc" }],
      skip,
      take: limit,
      include: {
        paidBy: {
          select: {
            id: true,
            username: true
          }
        },
        createdBy: {
          select: {
            id: true,
            username: true
          }
        },
        splits: {
          include: {
            user: {
              select: {
                id: true,
                username: true
              }
            }
          },
          orderBy: {
            user: {
              username: "asc"
            }
          }
        }
      }
    }),
    prisma.transactionSplit.findMany({
      where: {
        userId: user.id,
        transaction: { groupId }
      },
      select: {
        percentage: true,
        isPaid: true,
        transaction: {
          select: {
            amountCents: true
          }
        }
      }
    })
  ]);
  const users = members.map((member) => member.user);

  const totalSpendCents = userSplits.reduce(
    (sum, split) => sum + Math.round((split.transaction.amountCents * split.percentage) / 100),
    0
  );
  const totalOwingCents = userSplits
    .filter((split) => !split.isPaid)
    .reduce((sum, split) => sum + Math.round((split.transaction.amountCents * split.percentage) / 100), 0);

  const balances = users.map((user) => {
    let paidCents = 0;
    let owedCents = 0;
    let balanceCents = 0;

    for (const transaction of unpaidTransactions) {
      const hasUnpaidSplit = transaction.splits.some((split) => !split.isPaid);

      if (!hasUnpaidSplit) {
        continue;
      }

      if (transaction.paidByUserId === user.id) {
        paidCents += transaction.amountCents;

        for (const split of transaction.splits) {
          if (split.isPaid || split.userId === user.id) {
            continue;
          }

          balanceCents += Math.round((transaction.amountCents * split.percentage) / 100);
        }
      }

      const split = transaction.splits.find((item) => item.userId === user.id);
      if (split && !split.isPaid) {
        const shareCents = Math.round((transaction.amountCents * split.percentage) / 100);
        owedCents += shareCents;
        balanceCents -= shareCents;
      }
    }

    return {
      user,
      paidCents,
      owedCents,
      balanceCents
    };
  });

  const settlements = simplifyDebts(
    balances.map(({ user, balanceCents }) => ({
      userId: user.id,
      username: user.username,
      balanceCents
    }))
  );

  return {
    group,
    users,
    members,
    transactions,
    balances,
    settlements,
    userSummary: {
      totalSpendCents,
      totalOwingCents
    },
    transactionPagination: {
      page,
      limit,
      filter,
      descriptionSearch,
      amountSearch,
      total: transactionCount,
      totalPages
    }
  };
}

export async function getBudgetGroupMembers(groupId: string, user: BudgetActor) {
  const group = await requireBudgetGroupAccess(groupId, user);
  const [members, users] = await Promise.all([
    prisma.budgetGroupMember.findMany({
      where: { groupId },
      orderBy: [
        {
          user: {
            role: "desc"
          }
        },
        {
          user: {
            username: "asc"
          }
        }
      ],
      include: {
        user: {
          select: {
            id: true,
            username: true,
            role: true,
            createdAt: true
          }
        }
      }
    }),
    prisma.user.findMany({
      orderBy: [{ role: "desc" }, { username: "asc" }],
      select: {
        id: true,
        username: true,
        role: true
      }
    })
  ]);

  const memberIds = new Set(members.map((member) => member.userId));

  return {
    group,
    members,
    availableUsers: users.filter((candidate) => !memberIds.has(candidate.id))
  };
}

export async function createBudgetGroup(input: {
  name: string;
  createdByUserId: string;
  memberIds: string[];
}) {
  const uniqueMemberIds = Array.from(new Set(input.memberIds));

  return prisma.budgetGroup.create({
    data: {
      name: input.name,
      createdByUserId: input.createdByUserId,
      members: {
        create: uniqueMemberIds.map((userId) => ({
          userId,
          role: userId === input.createdByUserId ? Role.SUPERUSER : Role.USER
        }))
      }
    }
  });
}

export async function updateBudgetGroupName(groupId: string, name: string, actor: BudgetActor) {
  if (actor.role !== Role.SUPERUSER) {
    throw new BudgetError("Only admins can rename budget groups.");
  }
  await requireBudgetGroupAccess(groupId, actor);

  return prisma.budgetGroup.update({
    where: { id: groupId },
    data: { name: name.trim() }
  });
}

export async function deleteBudgetGroup(groupId: string, actor: BudgetActor) {
  await requireBudgetGroupAccess(groupId, actor);

  return prisma.budgetGroup.delete({
    where: { id: groupId }
  });
}

export async function addBudgetGroupMember(groupId: string, userId: string, actor: BudgetActor) {
  await requireBudgetGroupNotArchived(groupId, actor);

  return prisma.budgetGroupMember.create({
    data: {
      groupId,
      userId
    }
  });
}

export async function removeBudgetGroupMember(groupId: string, userId: string, actor: BudgetActor) {
  await requireBudgetGroupNotArchived(groupId, actor);

  const [memberCount, hasTransactions] = await Promise.all([
    prisma.budgetGroupMember.count({ where: { groupId } }),
    prisma.transaction.findFirst({
      where: {
        groupId,
        OR: [
          { paidByUserId: userId },
          {
            splits: {
              some: { userId }
            }
          }
        ]
      },
      select: { id: true }
    })
  ]);

  if (memberCount <= 1) {
    throw new BudgetError("Keep at least one member in a budget group.");
  }

  if (hasTransactions) {
    throw new BudgetError("This member is used by existing transactions and cannot be removed.");
  }

  return prisma.budgetGroupMember.delete({
    where: {
      groupId_userId: {
        groupId,
        userId
      }
    }
  });
}

export async function createBudgetUser(input: {
  username: string;
  passwordHash: string;
  salt: string;
  role?: Role;
}) {
  return prisma.user.create({
    data: {
      username: input.username,
      passwordHash: input.passwordHash,
      salt: input.salt,
      role: input.role ?? Role.USER
    }
  });
}

export async function createTransaction(input: {
  actor: BudgetActor;
  groupId: string;
  description: string;
  receiptItems?: string | null;
  amountCents: number;
  transactionDate: Date;
  paidByUserId: string;
  createdByUserId: string;
  splits: SplitInput[];
}) {
  validateSplits(input.splits);
  await requireBudgetGroupNotArchived(input.groupId, input.actor);

  const members = await prisma.budgetGroupMember.findMany({
    where: { groupId: input.groupId },
    select: { userId: true }
  });
  const memberIds = new Set(members.map((member) => member.userId));

  if (!memberIds.has(input.paidByUserId)) {
    throw new BudgetError("Choose a valid payer.");
  }

  for (const split of input.splits) {
    if (!memberIds.has(split.userId)) {
      throw new BudgetError("Splits can only include members of this budget group.");
    }
  }

  return prisma.transaction.create({
    data: {
      groupId: input.groupId,
      description: input.description,
      receiptItems: input.receiptItems?.trim() ? formatReceiptItems(input.receiptItems.trim()) : null,
      amountCents: input.amountCents,
      transactionDate: input.transactionDate,
      paidByUserId: input.paidByUserId,
      createdByUserId: input.createdByUserId,
      splits: {
        create: input.splits.map((split) => ({
          userId: split.userId,
          percentage: split.percentage,
          isPaid: splitIsPaidForUser({
            userId: split.userId,
            paidByUserId: input.paidByUserId
          })
        }))
      }
    }
  });
}

export async function importAsbCharges(input: {
  actor: BudgetActor;
  groupId: string;
  paidByUserId: string;
  createdByUserId: string;
  splits: SplitInput[];
  charges: Array<{ date: string; description: string; amountCents: number }>;
}) {
  if (input.charges.length === 0 || input.charges.length > 2000) {
    throw new BudgetError("Import between 1 and 2,000 statement charges at a time.");
  }
  validateSplits(input.splits);
  await requireBudgetGroupNotArchived(input.groupId, input.actor);

  const members = await prisma.budgetGroupMember.findMany({
    where: { groupId: input.groupId },
    select: { userId: true }
  });
  const memberIds = new Set(members.map((member) => member.userId));
  if (!memberIds.has(input.paidByUserId)) {
    throw new BudgetError("Choose a valid payer.");
  }
  if (input.splits.some((split) => !memberIds.has(split.userId))) {
    throw new BudgetError("Splits can only include members of this budget group.");
  }

  const charges = input.charges.map((charge) => {
    if (charge.description.trim().length < 2 || charge.description.length > 180) {
      throw new BudgetError("Each statement charge needs a description of 2 to 180 characters.");
    }
    if (!Number.isInteger(charge.amountCents) || charge.amountCents <= 0 || charge.amountCents > 100_000_000) {
      throw new BudgetError("Each statement charge must have a valid positive amount.");
    }
    return {
      date: charge.date,
      description: charge.description.trim(),
      amountCents: charge.amountCents,
      transactionDate: parseAucklandDateInput(charge.date)
    };
  });
  const sortedDates = charges.map((charge) => charge.transactionDate.getTime()).sort((left, right) => left - right);
  const minDate = new Date(sortedDates[0] - 24 * 60 * 60 * 1000);
  const maxDate = new Date(sortedDates[sortedDates.length - 1] + 2 * 24 * 60 * 60 * 1000);
  const dateKey = (date: Date) => getAucklandDateInputValue(date);

  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.transaction.findMany({
      where: {
        groupId: input.groupId,
        transactionDate: { gte: minDate, lt: maxDate },
        amountCents: { in: [...new Set(charges.map((charge) => charge.amountCents))] },
        description: { in: [...new Set(charges.map((charge) => charge.description))] }
      },
      select: { transactionDate: true, description: true, amountCents: true }
    });
    const existingCounts = new Map<string, number>();
    const signature = (date: string, description: string, amountCents: number) =>
      `${date}\u0000${description}\u0000${amountCents}`;
    for (const item of existing) {
      const key = signature(dateKey(item.transactionDate), item.description, item.amountCents);
      existingCounts.set(key, (existingCounts.get(key) ?? 0) + 1);
    }
    const newCharges = charges.filter((charge) => {
      const key = signature(charge.date, charge.description, charge.amountCents);
      const count = existingCounts.get(key) ?? 0;
      if (count > 0) {
        existingCounts.set(key, count - 1);
        return false;
      }
      return true;
    });

    if (newCharges.length === 0) return { created: 0, skipped: charges.length };

    const transactionIds = newCharges.map(() => randomUUID());
    const now = new Date();
    const transactionRows = newCharges.map((charge, index) => ({
      id: transactionIds[index],
      groupId: input.groupId,
      description: charge.description,
      amountCents: charge.amountCents,
      transactionDate: charge.transactionDate,
      paidByUserId: input.paidByUserId,
      createdByUserId: input.createdByUserId,
      createdAt: now,
      updatedAt: now
    }));
    const splitRows = transactionIds.flatMap((transactionId) =>
      input.splits.map((split) => ({
        id: randomUUID(),
        transactionId,
        userId: split.userId,
        percentage: split.percentage,
        isPaid: split.userId === input.paidByUserId
      }))
    );
    for (let index = 0; index < transactionRows.length; index += 500) {
      await transaction.transaction.createMany({ data: transactionRows.slice(index, index + 500) });
    }
    for (let index = 0; index < splitRows.length; index += 500) {
      await transaction.transactionSplit.createMany({ data: splitRows.slice(index, index + 500) });
    }
    return { created: newCharges.length, skipped: charges.length - newCharges.length };
  });
}

export async function updateTransaction(input: {
  actor: BudgetActor;
  transactionId: string;
  groupId: string;
  description: string;
  receiptItems?: string | null;
  amountCents: number;
  transactionDate: Date;
  paidByUserId: string;
  splits: SplitInput[];
}) {
  validateSplits(input.splits);
  await requireBudgetGroupNotArchived(input.groupId, input.actor);

  const existing = await prisma.transaction.findUnique({
    where: { id: input.transactionId },
    select: {
      groupId: true,
      paidByUserId: true,
      splits: {
        select: {
          userId: true,
          isPaid: true
        }
      }
    }
  });

  if (!existing || existing.groupId !== input.groupId) {
    throw new BudgetError("Transaction not found.");
  }

  const hasUnpaidSplit = existing.splits.some((split) => !split.isPaid);
  if (!hasUnpaidSplit) {
    throw new BudgetError("Paid transactions cannot be edited.");
  }

  const members = await prisma.budgetGroupMember.findMany({
    where: { groupId: input.groupId },
    select: { userId: true }
  });
  const memberIds = new Set(members.map((member) => member.userId));

  if (!memberIds.has(input.paidByUserId)) {
    throw new BudgetError("Choose a valid payer.");
  }

  for (const split of input.splits) {
    if (!memberIds.has(split.userId)) {
      throw new BudgetError("Splits can only include members of this budget group.");
    }
  }

  const paidStatusByUserId = new Map(existing.splits.map((split) => [split.userId, split.isPaid]));

  return prisma.transaction.update({
    where: { id: input.transactionId },
    data: {
      description: input.description,
      receiptItems: input.receiptItems?.trim() ? formatReceiptItems(input.receiptItems.trim()) : null,
      amountCents: input.amountCents,
      transactionDate: input.transactionDate,
      paidByUserId: input.paidByUserId,
      splits: {
        deleteMany: {},
        create: input.splits.map((split) => ({
          userId: split.userId,
          percentage: split.percentage,
          isPaid: splitIsPaidForUser({
            userId: split.userId,
            paidByUserId: input.paidByUserId,
            previousIsPaid: paidStatusByUserId.get(split.userId),
            previousPaidByUserId: existing.paidByUserId
          })
        }))
      }
    }
  });
}

export async function setSplitPaid(splitId: string, isPaid: boolean, user: BudgetActor) {
  const split = await prisma.transactionSplit.findUnique({
    where: { id: splitId },
    select: {
      userId: true,
      transaction: {
        select: {
          groupId: true,
          paidByUserId: true
        }
      }
    }
  });

  if (!split) {
    throw new BudgetError("Split not found.");
  }

  await requireBudgetGroupNotArchived(split.transaction.groupId, user);

  if (!isPaid && split.userId === split.transaction.paidByUserId) {
    throw new BudgetError("The payer's share stays marked paid.");
  }

  return prisma.transactionSplit.update({
    where: { id: splitId },
    data: { isPaid }
  });
}

export async function settleAllSplits(groupId: string, user: BudgetActor) {
  await requireBudgetGroupNotArchived(groupId, user);

  const result = await prisma.transactionSplit.updateMany({
    where: {
      isPaid: false,
      transaction: { groupId }
    },
    data: { isPaid: true }
  });

  if (result.count === 0) {
    throw new BudgetError("Everyone is already settled.");
  }

  return result;
}

export async function setTransactionSplitsPaid(transactionId: string, isPaid: boolean, user: BudgetActor) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    select: { groupId: true, paidByUserId: true }
  });

  if (!transaction) {
    throw new BudgetError("Transaction not found.");
  }

  await requireBudgetGroupNotArchived(transaction.groupId, user);

  if (!isPaid) {
    return prisma.transactionSplit.updateMany({
      where: {
        transactionId,
        userId: {
          not: transaction.paidByUserId
        }
      },
      data: { isPaid: false }
    });
  }

  return prisma.transactionSplit.updateMany({
    where: { transactionId },
    data: { isPaid: true }
  });
}

export async function deleteTransaction(transactionId: string, user: BudgetActor) {
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
    select: { groupId: true }
  });

  if (!transaction) {
    throw new BudgetError("Transaction not found.");
  }

  await requireBudgetGroupNotArchived(transaction.groupId, user);

  return prisma.transaction.delete({
    where: { id: transactionId }
  });
}
