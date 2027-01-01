import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingIncludes: { "/wizard/[wallet]/card": ["./assets/fonts/*.ttf", "./assets/card/*"], "/opengraph-image": ["./assets/fonts/*.ttf", "./assets/card/*"] },
  // Baked pictures keep their names when they are baked again, so they are kept for a day and refreshed behind the scenes after that.
  headers: async () => ["ui", "items", "figures"].map((dir) => ({ source: `/${dir}/:path*`, headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=2592000" }] })),
};

export default config;
