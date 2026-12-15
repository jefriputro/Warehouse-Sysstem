import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Aplikasi ini membaca langsung dari Neon (database live) pada setiap request,
  // jadi kita matikan cache statis agar data selalu segar.
  cacheComponents: false,
  partialPrefetching: false,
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
