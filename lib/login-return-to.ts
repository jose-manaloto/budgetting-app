export function loginReturnTo(value: string | undefined) {
  if (!value) return "/budget";
  try {
    const url = new URL(value, "http://nudget.local");
    if (url.origin === "http://nudget.local" && url.pathname === "/mcp/authorize") {
      return `${url.pathname}${url.search}`;
    }
  } catch {
    // Fall back to the dashboard for malformed or external destinations.
  }
  return "/budget";
}
