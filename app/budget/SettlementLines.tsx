import { UserSplitPill } from "@/app/budget/UserSplitPill";
import { formatCurrency } from "@/lib/currency";
import type { DebtSettlement } from "@/lib/settle-debts";
import { getUserPillTone } from "@/lib/user-colors";

type SettlementLinesProps = {
  settlements: DebtSettlement[];
  userToneById: Map<string, number>;
  emptyMessage?: string;
  className?: string;
};

export function SettlementLines({
  settlements,
  userToneById,
  emptyMessage = "Everyone is settled. No payments needed.",
  className = ""
}: SettlementLinesProps) {
  if (settlements.length === 0) {
    return <p className={`muted ${className}`.trim()}>{emptyMessage}</p>;
  }

  return (
    <ul className={`settlement-list ${className}`.trim()}>
      {settlements.map((settlement) => (
        <li className="settlement-line" key={`${settlement.fromUserId}-${settlement.toUserId}-${settlement.amountCents}`}>
          <div className="settlement-line__people">
            <UserSplitPill tone={getUserPillTone(settlement.fromUserId, userToneById)}>
              {settlement.fromUsername}
            </UserSplitPill>
            <span className="settlement-line__verb">owes</span>
            <UserSplitPill tone={getUserPillTone(settlement.toUserId, userToneById)}>
              {settlement.toUsername}
            </UserSplitPill>
          </div>
          <strong className="settlement-line__amount">{formatCurrency(settlement.amountCents)}</strong>
        </li>
      ))}
    </ul>
  );
}
