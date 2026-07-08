"use client";

import { type ReactNode } from "react";
import { useTheme } from "@/app/ThemeProvider";
import { getUserPillToneStyle } from "@/lib/user-colors";

type UserSplitPillProps = {
  tone: number;
  children: ReactNode;
};

export function UserSplitPill({ tone, children }: UserSplitPillProps) {
  const { theme } = useTheme();
  const { bg, fg } = getUserPillToneStyle(tone, theme);

  return (
    <span className="pill user-pill" style={{ backgroundColor: bg, color: fg }}>
      {children}
    </span>
  );
}
