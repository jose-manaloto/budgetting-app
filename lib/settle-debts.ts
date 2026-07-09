export type SettlementBalance = {
  userId: string;
  username: string;
  balanceCents: number;
};

export type DebtSettlement = {
  fromUserId: string;
  fromUsername: string;
  toUserId: string;
  toUsername: string;
  amountCents: number;
};

export function simplifyDebts(balances: SettlementBalance[]): DebtSettlement[] {
  const creditors = balances
    .filter((entry) => entry.balanceCents > 0)
    .map((entry) => ({
      userId: entry.userId,
      username: entry.username,
      cents: entry.balanceCents
    }))
    .sort((left, right) => right.cents - left.cents);

  const debtors = balances
    .filter((entry) => entry.balanceCents < 0)
    .map((entry) => ({
      userId: entry.userId,
      username: entry.username,
      cents: -entry.balanceCents
    }))
    .sort((left, right) => right.cents - left.cents);

  const settlements: DebtSettlement[] = [];
  let creditorIndex = 0;
  let debtorIndex = 0;

  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    const amountCents = Math.min(creditor.cents, debtor.cents);

    if (amountCents > 0) {
      settlements.push({
        fromUserId: debtor.userId,
        fromUsername: debtor.username,
        toUserId: creditor.userId,
        toUsername: creditor.username,
        amountCents
      });
    }

    creditor.cents -= amountCents;
    debtor.cents -= amountCents;

    if (creditor.cents === 0) {
      creditorIndex += 1;
    }

    if (debtor.cents === 0) {
      debtorIndex += 1;
    }
  }

  return settlements;
}
