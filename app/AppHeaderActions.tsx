"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { ThemeToggle } from "@/app/ThemeToggle";

type AppHeaderActionsProps = {
  children: ReactNode;
};

export function AppHeaderActions({ children }: AppHeaderActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();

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

  return (
    <div className="app-nav-actions">
      <ThemeToggle />
      <button
        className="menu-button"
        type="button"
        aria-expanded={isOpen}
        aria-controls={menuId}
        aria-label="Toggle navigation menu"
        onClick={() => setIsOpen((current) => !current)}
      >
        <span />
        <span />
        <span />
      </button>
      <div className={`app-nav-menu ${isOpen ? "is-open" : ""}`} id={menuId}>
        {children}
      </div>
    </div>
  );
}
