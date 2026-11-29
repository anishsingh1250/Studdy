import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every dashboard page is per-parent and live, so Clocked uses classic dynamic rendering.
  cacheComponents: false,
  // Embedded Postgres ships WASM + data files; load it from node_modules at runtime instead of bundling.
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
