"use client";

import { Role } from "@prisma/client";
import { useState } from "react";
import { createBudgetGroupAction } from "@/app/actions";
import { FormModal } from "@/app/budget/FormModal";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";

type GroupUser = {
  id: string;
  username: string;
  role: Role;
};

type CreateGroupModalProps = {
  currentUserId: string;
  triggerClassName?: string;
  triggerLabel: string;
  users: GroupUser[];
};

export function CreateGroupModal({ currentUserId, triggerClassName = "button button-small", triggerLabel, users }: CreateGroupModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button className={triggerClassName} type="button" onClick={() => setIsOpen(true)}>
        <Icon name="add" />
        {triggerLabel}
      </button>

      <FormModal
        description="Create a budget group and choose its initial members."
        isOpen={isOpen}
        title="New group"
        onClose={() => setIsOpen(false)}
      >
        <form action={createBudgetGroupAction}>
          <input name="redirectTo" type="hidden" value="/budget" />
          <label>
            Group name
            <input name="name" placeholder="Flat, Trip, Family" required />
          </label>

          <div className="split-grid">
            <strong>Initial members</strong>
            {users.map((user) => (
              <label className="checkbox-label" key={user.id}>
                <input name="memberId" type="checkbox" value={user.id} defaultChecked={user.id === currentUserId} />
                {user.username}
              </label>
            ))}
          </div>

          <div className="modal-actions">
            <button className="button button-secondary" type="button" onClick={() => setIsOpen(false)}>
              <Icon name="cancel" />
              Cancel
            </button>
            <SubmitButton loadingText="Creating...">
              <Icon name="add" />
              Create group
            </SubmitButton>
          </div>
        </form>
      </FormModal>
    </>
  );
}
