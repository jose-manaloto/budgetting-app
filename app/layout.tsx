import type { Metadata } from "next";
import { ThemeProvider } from "@/app/ThemeProvider";
import { ThemeScript } from "@/app/ThemeScript";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nudget",
  description: "A lightweight shared budget tracker for small groups.",
  icons: {
    icon: "/favicon-light.svg",
    apple: "/favicon-light.svg"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript />
        <link id="site-favicon" rel="icon" href="/favicon-light.svg" type="image/svg+xml" />
        <link id="site-apple-icon" rel="apple-touch-icon" href="/favicon-light.svg" />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
