export function ThemeScript() {
  const script = `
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

  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
