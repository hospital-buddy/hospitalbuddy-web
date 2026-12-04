import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  /* config options here */
  // cacheComponents / partialPrefetching are off: Cloudflare Workers can't resume
  // Partial Prerendering yet (opennextjs-cloudflare PR #1318). See lib/api.ts for caching.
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

// Lets `next dev` use the Cloudflare bindings in wrangler.jsonc (see open-next.config.ts).
initOpenNextCloudflareForDev();
