"use client";

import { useState } from "react";
import { updateBudgetGroupNameAction } from "@/app/actions";
import { FormModal } from "@/app/budget/FormModal";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";

type EditGroupNameModalProps = {
  groupId: string;
  groupName: string;
};

export function EditGroupNameModal({ groupId, groupName }: EditGroupNameModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button className="button button-secondary button-small" type="button" onClick={() => setIsOpen(true)}>
        <Icon name="edit" />
        Edit name
      </button>
      <FormModal
        description="Change the name shown for this group's transactions and balances."
        isOpen={isOpen}
        title="Edit group name"
        onClose={() => setIsOpen(false)}
      >
        <form action={updateBudgetGroupNameAction}>
          <input name="groupId" type="hidden" value={groupId} />
          <label>
            Group name
            <input name="name" autoComplete="off" defaultValue={groupName} minLength={2} required />
          </label>
          <div className="modal-actions">
            <button className="button button-secondary" type="button" onClick={() => setIsOpen(false)}>
              <Icon name="cancel" />
              Cancel
            </button>
            <SubmitButton loadingText="Saving...">
              <Icon name="save" />
              Save name
            </SubmitButton>
          </div>
        </form>
      </FormModal>
    </>
  );
}
