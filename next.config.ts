import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: the whole site builds to ./out (doc 06).
  output: "export",
  images: { unoptimized: true },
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
