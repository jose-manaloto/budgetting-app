"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/app/icons";

export function ScrollHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);

    onScroll();
    window.addEventListener("scroll", onScroll);

    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
      <Link className="brand" href="/">
        Budgetting
      </Link>
      <nav aria-label="Primary navigation">
        <a href="#features">Features</a>
        <a href="#security">Security</a>
        <Link className="button button-small" href="/login">
          <Icon name="login" />
          Sign in
        </Link>
      </nav>
    </header>
  );
}
