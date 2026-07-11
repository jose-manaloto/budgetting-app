export type Theme = "light" | "dark";

export const themeInitScript = `
  (function () {
    try {
      var stored = localStorage.getItem("theme");
      var theme = stored === "light" || stored === "dark"
        ? stored
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
      document.documentElement.dataset.theme = theme;
      document.documentElement.style.colorScheme = theme;
      var href = theme === "dark" ? "/favicon-dark.svg" : "/favicon-light.svg";
      var favicon = document.getElementById("site-favicon");
      var appleIcon = document.getElementById("site-apple-icon");
      if (favicon) favicon.href = href;
      if (appleIcon) appleIcon.href = href;
    } catch (error) {}
  })();
`;

export function getFaviconHref(theme: Theme) {
  return theme === "dark" ? "/favicon-dark.svg" : "/favicon-light.svg";
}

export function applyThemeToDocument(theme: Theme) {
  if (typeof document === "undefined") {
    return;
  }

  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;

  const href = getFaviconHref(theme);
  const favicon = document.getElementById("site-favicon") as HTMLLinkElement | null;
  const appleIcon = document.getElementById("site-apple-icon") as HTMLLinkElement | null;

  if (favicon) {
    favicon.href = href;
  }

  if (appleIcon) {
    appleIcon.href = href;
  }
}
