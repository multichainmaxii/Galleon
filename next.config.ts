import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingIncludes: { "/wizard/[wallet]/card": ["./assets/fonts/*"], "/opengraph-image": ["./assets/fonts/*"] },
};

export default config;
