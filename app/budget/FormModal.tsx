"use client";

import { type ReactNode, useEffect, useId } from "react";
import { createPortal } from "react-dom";

type FormModalProps = {
  children: ReactNode;
  description?: string;
  isOpen: boolean;
  onClose: () => void;
  size?: "default" | "wide";
  title: string;
};

export function FormModal({ children, description, isOpen, onClose, size = "default", title }: FormModalProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className={`modal-card modal-card-form ${size === "wide" ? "modal-card-form-wide" : ""}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId}>{title}</h2>
        {description ? (
          <p id={descriptionId} className="modal-card-description">
            {description}
          </p>
        ) : null}
        {children}
      </div>
    </div>,
    document.body
  );
}
