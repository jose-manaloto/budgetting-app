"use client";

import { Role } from "@prisma/client";
import { useState } from "react";
import { updateUserAction } from "@/app/actions";
import { FormModal } from "@/app/budget/FormModal";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";

type EditUserModalProps = {
  user: {
    id: string;
    role: Role;
    username: string;
  };
};

export function EditUserModal({ user }: EditUserModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button className="button button-secondary button-small" type="button" onClick={() => setIsOpen(true)}>
        <Icon name="edit" />
        Edit
      </button>

      <FormModal
        description={`Update account details for ${user.username}. Leave password blank to keep the current password.`}
        isOpen={isOpen}
        title="Edit user"
        onClose={() => setIsOpen(false)}
      >
        <form action={updateUserAction}>
          <input name="redirectTo" type="hidden" value="/budget/users" />
          <input name="userId" type="hidden" value={user.id} />
          <label>
            Username
            <input name="username" autoComplete="off" defaultValue={user.username} required />
          </label>
          <label>
            New password
            <input name="password" type="password" minLength={8} placeholder="Leave blank to keep current password" />
          </label>
          <label>
            Role
            <select name="role" defaultValue={user.role}>
              <option value={Role.USER}>User</option>
              <option value={Role.SUPERUSER}>Super user</option>
            </select>
          </label>
          <div className="modal-actions">
            <button className="button button-secondary" type="button" onClick={() => setIsOpen(false)}>
              <Icon name="cancel" />
              Cancel
            </button>
            <SubmitButton loadingText="Updating...">
              <Icon name="save" />
              Update user
            </SubmitButton>
          </div>
        </form>
      </FormModal>
    </>
  );
}
