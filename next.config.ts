import type { NextConfig } from "next";

const config: NextConfig = {
  // The share-card routes read font files from /assets at runtime.
  outputFileTracingIncludes: {
    "/vault/[address]/card": ["./assets/fonts/*.woff"],
    "/assay/[mint]/card": ["./assets/fonts/*.woff"],
  },
};

export default config;
