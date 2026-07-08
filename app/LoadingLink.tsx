"use client";

import Link from "next/link";
import { type MouseEvent, type ReactNode, useState } from "react";

type LoadingLinkProps = {
  children: ReactNode;
  className?: string;
  href: string;
};

export function LoadingLink({ children, className, href }: LoadingLinkProps) {
  const [isLoading, setIsLoading] = useState(false);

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

    setIsLoading(true);
  }

  return (
    <Link className={className} href={href} onClick={onClick} aria-disabled={isLoading} aria-busy={isLoading}>
      {isLoading ? <span className="button-spinner" aria-hidden="true" /> : null}
      {children}
    </Link>
  );
}
