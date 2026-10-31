/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [{
      source: "/mcp/authorize",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "no-referrer" }
      ]
    }];
  }
};

export default nextConfig;
