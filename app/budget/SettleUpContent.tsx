"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FormModal } from "@/app/budget/FormModal";
import { SettlementLines } from "@/app/budget/SettlementLines";
import { settleAllWithFeedbackAction, type TogglePaidState } from "@/app/actions";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";
import { launchFireworks } from "@/lib/fireworks";
import { isBudgetGroupArchived } from "@/lib/budget-group";
import type { DebtSettlement } from "@/lib/settle-debts";

type SettleUpContentProps = {
  archivedAt?: Date | null;
  groupId: string;
  settlements: DebtSettlement[];
  userToneById: Map<string, number>;
  emptyMessage?: string;
};

const initialState: TogglePaidState = {
  successKey: 0,
  isPaid: false
};

export function SettleUpContent({
  archivedAt = null,
  groupId,
  settlements,
  userToneById,
  emptyMessage = "Everyone is settled. No payments needed."
}: SettleUpContentProps) {
  const router = useRouter();
  const celebratedKeyRef = useRef(0);
  const [isOpen, setIsOpen] = useState(false);
  const [state, formAction] = useActionState(settleAllWithFeedbackAction, initialState);
  const isArchived = isBudgetGroupArchived(archivedAt);

  useEffect(() => {
    if (!state.successKey || state.error || !state.isPaid || celebratedKeyRef.current === state.successKey) {
      return;
    }

    celebratedKeyRef.current = state.successKey;
    setIsOpen(false);
    launchFireworks();
    router.refresh();
  }, [router, state.error, state.isPaid, state.successKey]);

  return (
    <div className="settle-up-content">
      <SettlementLines emptyMessage={emptyMessage} settlements={settlements} userToneById={userToneById} />
      {settlements.length > 0 && !isArchived ? (
        <>
          <button
            className="button button-secondary button-small settle-all-button"
            type="button"
            onClick={() => setIsOpen(true)}
          >
            <Icon name="paid" />
            Settle all
          </button>

          <FormModal
            description="This marks every outstanding split in this group as paid. You can undo individual splits from the transactions list."
            isOpen={isOpen}
            title="Settle all balances?"
            onClose={() => setIsOpen(false)}
          >
            <SettlementLines settlements={settlements} userToneById={userToneById} />
            {state.error ? <div className="message message-error">{state.error}</div> : null}
            <div className="modal-actions">
              <button className="button button-secondary" type="button" onClick={() => setIsOpen(false)}>
                <Icon name="cancel" />
                Cancel
              </button>
              <form action={formAction}>
                <input name="groupId" type="hidden" value={groupId} />
                <SubmitButton className="button button-secondary" loadingText="Settling...">
                  <Icon name="paid" />
                  Settle all
                </SubmitButton>
              </form>
            </div>
          </FormModal>
        </>
      ) : null}
    </div>
  );
}
