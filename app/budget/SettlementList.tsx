import { SettleUpContent } from "@/app/budget/SettleUpContent";
import type { DebtSettlement } from "@/lib/settle-debts";

type SettlementListProps = {
  archivedAt?: Date | null;
  groupId: string;
  settlements: DebtSettlement[];
  userToneById: Map<string, number>;
};

export function SettlementList({ archivedAt = null, groupId, settlements, userToneById }: SettlementListProps) {
  return (
    <section className="settlements-panel card settlements-panel--members" aria-label="Settle up">
      <h2>Settle up</h2>
      {settlements.length > 0 ? (
        <p className="muted settlements-panel__intro">The simplest way to clear outstanding balances.</p>
      ) : null}
      <SettleUpContent
        archivedAt={archivedAt}
        groupId={groupId}
        settlements={settlements}
        userToneById={userToneById}
      />
    </section>
  );
}
