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

type AddTransactionModalProps = {
  currentUserId: string;
  defaultDate: string;
  groupId: string;
  groupName: string;
  triggerClassName?: string;
  triggerLabel?: string;
  users: SplitUser[];
};

export function AddTransactionModal({
  currentUserId,
  defaultDate,
  groupId,
  groupName,
  triggerClassName = "button button-small",
  triggerLabel = "Add",
  users
}: AddTransactionModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button className={triggerClassName} type="button" onClick={() => setIsOpen(true)} disabled={users.length === 0}>
        <Icon name="add" />
        {triggerLabel}
      </button>

      <FormModal
        description={`Add a shared cost for ${groupName}, choose who paid, and split it across group members.`}
        isOpen={isOpen}
        size="wide"
        title="Add transaction"
        onClose={() => setIsOpen(false)}
      >
        {users.length === 0 ? (
          <p className="muted">Add members before creating transactions.</p>
        ) : (
          <AddTransactionForm
            currentUserId={currentUserId}
            defaultDate={defaultDate}
            groupId={groupId}
            redirectTo={`/budget/groups/${groupId}`}
            users={users}
            onCancel={() => setIsOpen(false)}
          />
        )}
      </FormModal>
    </>
  );
}
