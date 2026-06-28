import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // API routes invoke CLI tools (nargo, bb, stellar) — must run as Node.js, not Edge
  serverExternalPackages: [],
};

export default nextConfig;
