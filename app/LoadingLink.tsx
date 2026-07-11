"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useState } from "react";

type LoadingLinkProps = {
  "aria-label"?: string;
  children: ReactNode;
  className?: string;
  href: string;
  scroll?: boolean;
};

function canonicalHref(pathname: string, search: string) {
  const params = new URLSearchParams(search);
  const sorted = [...params.entries()].sort(([left], [right]) => left.localeCompare(right));
  const normalized = new URLSearchParams(sorted);
  const query = normalized.toString();

  return query ? `${pathname}?${query}` : pathname;
}

function normalizeHref(href: string) {
  const url = new URL(href, "http://budget.local");

  return canonicalHref(url.pathname, url.search.slice(1));
}

function getCurrentHref(pathname: string, searchParams: { toString(): string }) {
  return canonicalHref(pathname, searchParams.toString());
}

export function LoadingLink({ children, className, href, scroll = true, "aria-label": ariaLabel }: LoadingLinkProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const currentHref = getCurrentHref(pathname, searchParams);
  const isLoading = pendingHref !== null && normalizeHref(pendingHref) !== currentHref;

  useEffect(() => {
    if (pendingHref === null) {
      return;
    }

    if (normalizeHref(pendingHref) === currentHref) {
      setPendingHref(null);
    }
  }, [currentHref, pendingHref]);

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }

    if (normalizeHref(href) === currentHref) {
      return;
    }

    setPendingHref(href);
  }

  return (
    <Link
      aria-busy={isLoading}
      aria-disabled={isLoading}
      aria-label={ariaLabel}
      className={className}
      href={href}
      onClick={onClick}
      scroll={scroll}
    >
      {isLoading ? <span className="button-spinner" aria-hidden="true" /> : children}
    </Link>
  );
}
