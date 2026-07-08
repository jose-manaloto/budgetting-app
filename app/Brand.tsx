import Link from "next/link";
import { NudgetLogo } from "@/app/NudgetLogo";

type BrandProps = {
  href: string;
};

export function Brand({ href }: BrandProps) {
  return (
    <Link className="brand" href={href}>
      <NudgetLogo />
    </Link>
  );
}
