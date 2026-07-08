"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type MouseEvent, type ReactNode, useState } from "react";

type LoadingLinkProps = {
  children: ReactNode;
  className?: string;
  href: string;
  scroll?: boolean;
};

function normalizeHref(href: string) {
  const url = new URL(href, "http://nudget.local");
  const query = url.searchParams.toString();
  return query ? `${url.pathname}?${query}` : url.pathname;
}

function getCurrentHref(pathname: string, searchParams: { toString(): string }) {
  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function LoadingLink({ children, className, href, scroll = true }: LoadingLinkProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const currentHref = getCurrentHref(pathname, searchParams);
  const isLoading = pendingHref !== null && normalizeHref(pendingHref) !== currentHref;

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

    setPendingHref(href);
  }

  return (
    <Link
      className={className}
      href={href}
      onClick={onClick}
      scroll={scroll}
      aria-disabled={isLoading}
      aria-busy={isLoading}
    >
      {isLoading ? <span className="button-spinner" aria-hidden="true" /> : children}
    </Link>
  );
}
