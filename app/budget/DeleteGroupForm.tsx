"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { deleteBudgetGroupAction } from "@/app/actions";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";

type DeleteGroupFormProps = {
  groupId: string;
  name: string;
  transactionCount: number;
};

export function DeleteGroupForm({ groupId, name, transactionCount }: DeleteGroupFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const modal = isOpen ? (
    <div className="modal-backdrop" role="presentation" onClick={() => setIsOpen(false)}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>Delete budget group?</h2>
        <p>
          This will permanently delete <strong>{name}</strong>, its members, and {transactionCount} transaction
          {transactionCount === 1 ? "" : "s"}.
        </p>
        <div className="modal-actions">
          <button className="button button-secondary" type="button" onClick={() => setIsOpen(false)}>
            <Icon name="cancel" />
            Cancel
          </button>
          <form action={deleteBudgetGroupAction}>
            <input name="groupId" type="hidden" value={groupId} />
            <SubmitButton className="button button-danger" loadingText="Deleting...">
              <Icon name="trash" />
              Delete
            </SubmitButton>
          </form>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        className="button button-danger button-small"
        type="button"
        onClick={() => setIsOpen(true)}
      >
        <Icon name="trash" />
        Delete group
      </button>

      {modal && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
