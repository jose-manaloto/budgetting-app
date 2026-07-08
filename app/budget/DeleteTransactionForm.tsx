"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { deleteTransactionAction } from "@/app/actions";
import { Icon } from "@/app/icons";
import { SubmitButton } from "@/app/SubmitButton";

type DeleteTransactionFormProps = {
  groupId: string;
  transactionId: string;
  description: string;
};

export function DeleteTransactionForm({ groupId, transactionId, description }: DeleteTransactionFormProps) {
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
        <h2 id={titleId}>Delete transaction?</h2>
        <p>
          This will permanently delete <strong>{description}</strong> and its splits.
        </p>
        <div className="modal-actions">
          <button className="button button-secondary" type="button" onClick={() => setIsOpen(false)}>
            <Icon name="cancel" />
            Cancel
          </button>
          <form action={deleteTransactionAction}>
            <input name="groupId" type="hidden" value={groupId} />
            <input name="transactionId" type="hidden" value={transactionId} />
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
        className="icon-button icon-button-danger"
        type="button"
        aria-label="Delete transaction"
        onClick={() => setIsOpen(true)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 12H7L6 9Zm3 2v8h2v-8H9Zm4 0v8h2v-8h-2Z" />
        </svg>
      </button>

      {modal && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
