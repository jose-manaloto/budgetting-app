"use client";

import { Role } from "@prisma/client";
import { useState } from "react";
import { createUserAction } from "@/app/actions";
import { FormModal } from "@/app/budget/FormModal";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";

type CreateUserModalProps = {
  triggerClassName?: string;
  triggerLabel?: string;
};

export function CreateUserModal({ triggerClassName = "button button-small", triggerLabel = "Add user" }: CreateUserModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button className={triggerClassName} type="button" onClick={() => setIsOpen(true)}>
        <Icon name="add" />
        {triggerLabel}
      </button>

      <FormModal
        description="Create a user and set their initial password."
        isOpen={isOpen}
        title="Add user"
        onClose={() => setIsOpen(false)}
      >
        <form action={createUserAction}>
          <input name="redirectTo" type="hidden" value="/budget/users" />
          <label>
            Username
            <input name="username" autoComplete="off" required />
          </label>
          <label>
            Initial password
            <input name="password" type="password" minLength={8} required />
          </label>
          <label>
            Role
            <select name="role" defaultValue={Role.USER}>
              <option value={Role.USER}>User</option>
              <option value={Role.SUPERUSER}>Super user</option>
            </select>
          </label>
          <div className="modal-actions">
            <button className="button button-secondary" type="button" onClick={() => setIsOpen(false)}>
              <Icon name="cancel" />
              Cancel
            </button>
            <SubmitButton loadingText="Creating...">
              <Icon name="add" />
              Create user
            </SubmitButton>
          </div>
        </form>
      </FormModal>
    </>
  );
}
