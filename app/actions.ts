"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, createPassword, destroySession, requireSuperUser, requireUser, verifyPassword } from "@/lib/auth";
import {
  addBudgetGroupMember,
  createBudgetUser,
  createBudgetGroup,
  deleteBudgetGroup,
  createTransaction,
  importAsbCharges,
  deleteTransaction,
  dollarsToCents,
  parseAucklandDateInput,
  removeBudgetGroupMember,
  setBudgetGroupArchivedState,
  setSplitPaid,
  settleAllSplits,
  setTransactionSplitsPaid,
  updateTransaction,
  updateBudgetGroupName
} from "@/lib/budget";
import { prisma } from "@/lib/db";
import { loginReturnTo } from "@/lib/login-return-to";

function getString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirectWithError(path: string, error: unknown): never {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

export async function loginAction(formData: FormData) {
  const username = getString(formData, "username").trim();
  const password = getString(formData, "password");
  const returnTo = loginReturnTo(getString(formData, "returnTo"));
  const loginError = (message: string): never => {
    const params = new URLSearchParams({ error: message });
    if (returnTo !== "/budget") params.set("returnTo", returnTo);
    redirect(`/login?${params}`);
  };

  if (!username || !password) {
    loginError("Enter your username and password.");
  }

  const user = await prisma.user.findUnique({
    where: { username }
  });

  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    return loginError("Invalid username or password.");
  }

  await destroySession();
  await createSession(user.id);
  redirect(returnTo);
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function createUserAction(formData: FormData) {
  await requireSuperUser();

  const redirectTo = getString(formData, "redirectTo") || "/budget/users";
  const username = getString(formData, "username");
  const password = getString(formData, "password");
  const role = getString(formData, "role") === Role.SUPERUSER ? Role.SUPERUSER : Role.USER;

  try {
    if (username.length < 2) {
      throw new Error("Username must be at least 2 characters.");
    }

    if (password.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }

    const passwordData = createPassword(password);
    await createBudgetUser({
      username,
      ...passwordData,
      role
    });
  } catch (error) {
    redirectWithError(redirectTo, error);
  }

  revalidatePath("/budget");
  revalidatePath("/budget/users");
  redirect("/budget/users?created=1");
}

export async function updateUserAction(formData: FormData) {
  await requireSuperUser();

  const redirectTo = getString(formData, "redirectTo") || "/budget/users";
  const userId = getString(formData, "userId");
  const username = getString(formData, "username");
  const password = getString(formData, "password");
  const role = getString(formData, "role") === Role.SUPERUSER ? Role.SUPERUSER : Role.USER;

  try {
    if (!userId) {
      throw new Error("Choose a user.");
    }

    if (username.length < 2) {
      throw new Error("Username must be at least 2 characters.");
    }

    if (role === Role.USER) {
      const existingUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { role: true }
      });

      if (existingUser?.role === Role.SUPERUSER) {
        const superUserCount = await prisma.user.count({
          where: { role: Role.SUPERUSER }
        });

        if (superUserCount <= 1) {
          throw new Error("Keep at least one super user.");
        }
      }
    }

    if (password && password.length < 8) {
      throw new Error("Password must be at least 8 characters.");
    }

    const passwordData = password ? createPassword(password) : null;

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: {
          username,
          role,
          ...(passwordData ?? {})
        }
      }),
      ...(passwordData
        ? [
            prisma.session.deleteMany({
              where: { userId }
            }),
            prisma.mcpAuthorizationCode.deleteMany({
              where: { userId }
            })
          ]
        : [])
    ]);
  } catch (error) {
    redirectWithError(redirectTo, error);
  }

  revalidatePath("/budget");
  revalidatePath("/budget/users");
  redirect("/budget/users?updated=1");
}

export async function createBudgetGroupAction(formData: FormData) {
  const user = await requireSuperUser();
  const redirectTo = getString(formData, "redirectTo") || "/budget";
  const name = getString(formData, "name");
  const memberIds = formData.getAll("memberId").filter((value): value is string => typeof value === "string");
  let groupId = "";

  try {
    if (name.length < 2) {
      throw new Error("Group name must be at least 2 characters.");
    }

    if (memberIds.length === 0) {
      throw new Error("Choose at least one group member.");
    }

    const group = await createBudgetGroup({
      name,
      createdByUserId: user.id,
      memberIds
    });
    groupId = group.id;
  } catch (error) {
    redirectWithError(redirectTo, error);
  }

  revalidatePath("/budget");
  redirect(`/budget/groups/${groupId}?createdGroup=1`);
}

export async function deleteBudgetGroupAction(formData: FormData) {
  const user = await requireSuperUser();
  const groupId = getString(formData, "groupId");

  try {
    if (!groupId) {
      throw new Error("Choose a group to delete.");
    }

    await deleteBudgetGroup(groupId, user);
  } catch (error) {
    redirectWithError("/budget", error);
  }

  revalidatePath("/budget");
  redirect("/budget?groupDeleted=1");
}

export async function updateBudgetGroupNameAction(formData: FormData) {
  const user = await requireSuperUser();
  const groupId = getString(formData, "groupId");
  const name = getString(formData, "name");

  try {
    if (!groupId) {
      throw new Error("Choose a budget group.");
    }
    if (name.length < 2) {
      throw new Error("Group name must be at least 2 characters.");
    }

    await updateBudgetGroupName(groupId, name, user);
  } catch (error) {
    redirectWithError(`/budget/groups/${groupId}`, error);
  }

  revalidatePath("/budget");
  revalidatePath(`/budget/groups/${groupId}`);
  redirect(`/budget/groups/${groupId}?renamed=1`);
}

export async function toggleGroupArchiveAction(formData: FormData) {
  const user = await requireSuperUser();
  const groupId = getString(formData, "groupId");
  const shouldArchive = getString(formData, "shouldArchive") === "true";

  try {
    if (!groupId) {
      throw new Error("Choose a group to archive or unarchive.");
    }

    await setBudgetGroupArchivedState(groupId, shouldArchive, user);
  } catch (error) {
    redirectWithError(`/budget/groups/${groupId}`, error);
  }

  revalidatePath("/budget");
  revalidatePath(`/budget/groups/${groupId}`);
  revalidatePath(`/budget/groups/${groupId}/members`);
  redirect(`/budget/groups/${groupId}?${shouldArchive ? "archived=1" : "unarchived=1"}`);
}

export async function addBudgetGroupMemberAction(formData: FormData) {
  const user = await requireSuperUser();
  const groupId = getString(formData, "groupId");
  const userId = getString(formData, "userId");

  try {
    if (!groupId || !userId) {
      throw new Error("Choose a user to add.");
    }

    await addBudgetGroupMember(groupId, userId, user);
  } catch (error) {
    redirectWithError(`/budget/groups/${groupId}/members`, error);
  }

  revalidatePath(`/budget/groups/${groupId}`);
  revalidatePath(`/budget/groups/${groupId}/members`);
  redirect(`/budget/groups/${groupId}/members?memberAdded=1`);
}

export async function removeBudgetGroupMemberAction(formData: FormData) {
  const user = await requireSuperUser();
  const groupId = getString(formData, "groupId");
  const userId = getString(formData, "userId");

  try {
    if (!groupId || !userId) {
      throw new Error("Choose a member to remove.");
    }

    await removeBudgetGroupMember(groupId, userId, user);
  } catch (error) {
    redirectWithError(`/budget/groups/${groupId}/members`, error);
  }

  revalidatePath(`/budget/groups/${groupId}`);
  revalidatePath(`/budget/groups/${groupId}/members`);
  redirect(`/budget/groups/${groupId}/members?memberRemoved=1`);
}

export async function createTransactionAction(formData: FormData) {
  const user = await requireUser();
  const groupId = getString(formData, "groupId");
  const redirectTo = getString(formData, "redirectTo") || `/budget/groups/${groupId}`;
  const description = getString(formData, "description");
  const receiptItems = getString(formData, "receiptItems");
  const amount = getString(formData, "amount");
  const transactionDate = getString(formData, "transactionDate");
  const paidByUserId = getString(formData, "paidByUserId");
  const userIds = formData.getAll("splitUserId").filter((value): value is string => typeof value === "string");

  try {
    if (description.length < 2) {
      throw new Error("Description must be at least 2 characters.");
    }

    if (receiptItems.length > 4000) {
      throw new Error("Receipt items must be 4000 characters or fewer.");
    }

    const splits = userIds.map((userId) => ({
      userId,
      percentage: Number(getString(formData, `split-${userId}`))
    }));

    await createTransaction({
      actor: user,
      groupId,
      description,
      receiptItems: receiptItems || null,
      amountCents: dollarsToCents(amount),
      transactionDate: parseAucklandDateInput(transactionDate),
      paidByUserId,
      createdByUserId: user.id,
      splits
    });
  } catch (error) {
    redirectWithError(redirectTo, error);
  }

  revalidatePath(`/budget/groups/${groupId}`);
  redirect(`/budget/groups/${groupId}?created=1`);
}

export async function importAsbStatementAction(formData: FormData) {
  const user = await requireUser();
  const groupId = getString(formData, "groupId");
  const redirectTo = `/budget/groups/${groupId}`;
  let result: { created: number; skipped: number };

  try {
    const rawCharges = getString(formData, "charges");
    if (!rawCharges || rawCharges.length > 800_000) {
      throw new Error("The statement import is empty or too large. Try a shorter date range.");
    }
    const parsedCharges: unknown = JSON.parse(rawCharges);
    if (!Array.isArray(parsedCharges)) {
      throw new Error("The statement data is invalid. Please upload it again.");
    }
    const charges = parsedCharges.map((value) => {
      if (!value || typeof value !== "object") {
        throw new Error("The statement data is invalid. Please upload it again.");
      }
      const charge = value as { date?: unknown; description?: unknown; amountCents?: unknown };
      if (
        typeof charge.date !== "string" ||
        typeof charge.description !== "string" ||
        typeof charge.amountCents !== "number"
      ) {
        throw new Error("The statement data is invalid. Please upload it again.");
      }
      return { date: charge.date, description: charge.description, amountCents: charge.amountCents };
    });
    const userIds = formData.getAll("splitUserId").filter((value): value is string => typeof value === "string");
    const splits = userIds.map((userId) => ({
      userId,
      percentage: Number(getString(formData, `split-${userId}`))
    }));
    result = await importAsbCharges({
      actor: user,
      groupId,
      paidByUserId: getString(formData, "paidByUserId"),
      createdByUserId: user.id,
      splits,
      charges
    });
  } catch (error) {
    redirectWithError(redirectTo, error);
  }

  revalidatePath(redirectTo);
  redirect(`${redirectTo}?imported=${result.created}&skipped=${result.skipped}`);
}

export async function updateTransactionAction(formData: FormData) {
  const user = await requireUser();
  const groupId = getString(formData, "groupId");
  const transactionId = getString(formData, "transactionId");
  const redirectTo = getString(formData, "redirectTo") || `/budget/groups/${groupId}`;
  const description = getString(formData, "description");
  const receiptItems = getString(formData, "receiptItems");
  const amount = getString(formData, "amount");
  const transactionDate = getString(formData, "transactionDate");
  const paidByUserId = getString(formData, "paidByUserId");
  const userIds = formData.getAll("splitUserId").filter((value): value is string => typeof value === "string");

  try {
    if (!transactionId) {
      throw new Error("Choose a transaction to edit.");
    }

    if (description.length < 2) {
      throw new Error("Description must be at least 2 characters.");
    }

    if (receiptItems.length > 4000) {
      throw new Error("Receipt items must be 4000 characters or fewer.");
    }

    const splits = userIds.map((userId) => ({
      userId,
      percentage: Number(getString(formData, `split-${userId}`))
    }));

    await updateTransaction({
      actor: user,
      transactionId,
      groupId,
      description,
      receiptItems: receiptItems || null,
      amountCents: dollarsToCents(amount),
      transactionDate: parseAucklandDateInput(transactionDate),
      paidByUserId,
      splits
    });
  } catch (error) {
    redirectWithError(redirectTo, error);
  }

  revalidatePath(`/budget/groups/${groupId}`);
  redirect(`/budget/groups/${groupId}?updated=1`);
}

export async function togglePaidAction(formData: FormData) {
  const user = await requireUser();

  const groupId = getString(formData, "groupId");
  const splitId = getString(formData, "splitId");
  const isPaid = formData.get("isPaid") === "true";

  try {
    await setSplitPaid(splitId, isPaid, user);
  } catch (error) {
    redirectWithError(`/budget/groups/${groupId}`, error);
  }

  revalidatePath(`/budget/groups/${groupId}`);
}

export type TogglePaidState = {
  successKey: number;
  isPaid: boolean;
  error?: string;
};

export async function togglePaidWithFeedbackAction(
  _state: TogglePaidState,
  formData: FormData
): Promise<TogglePaidState> {
  const user = await requireUser();

  const groupId = getString(formData, "groupId");
  const splitId = getString(formData, "splitId");
  const isPaid = formData.get("isPaid") === "true";

  try {
    await setSplitPaid(splitId, isPaid, user);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong.";
    return {
      successKey: Date.now(),
      isPaid: false,
      error: message
    };
  }

  revalidatePath(`/budget/groups/${groupId}`);
  return {
    successKey: Date.now(),
    isPaid
  };
}

export async function settleAllWithFeedbackAction(
  _state: TogglePaidState,
  formData: FormData
): Promise<TogglePaidState> {
  const user = await requireUser();

  const groupId = getString(formData, "groupId");

  try {
    await settleAllSplits(groupId, user);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong.";
    return {
      successKey: Date.now(),
      isPaid: false,
      error: message
    };
  }

  return {
    successKey: Date.now(),
    isPaid: true
  };
}

export async function toggleTransactionPaidWithFeedbackAction(
  _state: TogglePaidState,
  formData: FormData
): Promise<TogglePaidState> {
  const user = await requireUser();

  const groupId = getString(formData, "groupId");
  const transactionId = getString(formData, "transactionId");
  const isPaid = formData.get("isPaid") === "true";

  try {
    await setTransactionSplitsPaid(transactionId, isPaid, user);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong.";
    return {
      successKey: Date.now(),
      isPaid: false,
      error: message
    };
  }

  revalidatePath(`/budget/groups/${groupId}`);
  return {
    successKey: Date.now(),
    isPaid
  };
}

export async function deleteTransactionAction(formData: FormData) {
  const user = await requireUser();

  const groupId = getString(formData, "groupId");
  const transactionId = getString(formData, "transactionId");

  try {
    await deleteTransaction(transactionId, user);
  } catch (error) {
    redirectWithError(`/budget/groups/${groupId}`, error);
  }

  revalidatePath(`/budget/groups/${groupId}`);
  redirect(`/budget/groups/${groupId}?deleted=1`);
}
