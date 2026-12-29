import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server.js + only the node_modules it actually needs,
  // instead of shipping the whole node_modules tree -- what the Dockerfile
  // build (for Coolify) copies into the final image.
  output: "standalone",
  // Load exceljs from node_modules at runtime instead of bundling it: its
  // unzipper dependency (>= 0.12.5, forced via package.json overrides for a
  // security fix) has an optional require('@aws-sdk/client-s3') that
  // Turbopack can't resolve.
  serverExternalPackages: ["exceljs"],
  experimental: {
    // Room for the cluster-selection .xlsx upload on the Household listers tab.
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
