"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, type ReactNode, useTransition } from "react";

type LoadingLinkProps = {
  children: ReactNode;
  className?: string;
  href: string;
};

export function LoadingLink({ children, className, href }: LoadingLinkProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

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

    event.preventDefault();
    startTransition(() => {
      router.push(href);
    });
  }

  return (
    <Link className={className} href={href} onClick={onClick} aria-disabled={isPending} aria-busy={isPending}>
      {isPending ? <span className="button-spinner" aria-hidden="true" /> : null}
      {children}
    </Link>
  );
}
