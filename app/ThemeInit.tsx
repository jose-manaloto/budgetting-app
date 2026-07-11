"use client";

import { themeInitScript } from "@/lib/theme";

export function ThemeInit() {
  if (typeof window !== "undefined") {
    return null;
  }

  return (
    <script
      dangerouslySetInnerHTML={{
        __html: themeInitScript
      }}
    />
  );
}
