"use client";

import { useState } from "react";
import { AddTransactionForm } from "@/app/budget/AddTransactionForm";
import { FormModal } from "@/app/budget/FormModal";
import { Icon } from "@/app/icons";

type SplitUser = {
  id: string;
  username: string;
  defaultPercentage: number;
};

type EditTransactionModalProps = {
  currentUserId: string;
  description: string;
  groupId: string;
  groupName: string;
  transaction: {
    amount: string;
    description: string;
    id: string;
    paidByUserId: string;
    receiptItems: string | null;
    transactionDate: string;
  };
  users: SplitUser[];
};

export function EditTransactionModal({
  currentUserId,
  description,
  groupId,
  groupName,
  transaction,
  users
}: EditTransactionModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        className="icon-button"
        type="button"
        aria-label={`Edit ${description}`}
        title="Edit transaction"
        onClick={() => setIsOpen(true)}
      >
        <Icon name="edit" />
      </button>

      <FormModal
        description={`Update this unpaid transaction for ${groupName}.`}
        isOpen={isOpen}
        size="wide"
        title="Edit transaction"
        onClose={() => setIsOpen(false)}
      >
        <AddTransactionForm
          currentUserId={currentUserId}
          defaultDate={transaction.transactionDate}
          groupId={groupId}
          redirectTo={`/budget/groups/${groupId}`}
          transaction={transaction}
          users={users}
          onCancel={() => setIsOpen(false)}
        />
      </FormModal>
    </>
  );
}
