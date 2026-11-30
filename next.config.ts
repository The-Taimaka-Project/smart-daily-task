import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server.js + only the node_modules it actually needs,
  // instead of shipping the whole node_modules tree -- what the Dockerfile
  // build (for Coolify) copies into the final image.
  output: "standalone",
  experimental: {
    // Room for the cluster-selection .xlsx upload on the Household listers tab.
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
