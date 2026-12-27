import type { NextConfig } from "next";

const config: NextConfig = {
  // The share-card routes read fonts and paintings from /assets at runtime.
  outputFileTracingIncludes: {
    "/vault/[address]/card": ["./assets/fonts/*.woff", "./assets/cards/*.jpg"],
    "/assay/[mint]/card": ["./assets/fonts/*.woff", "./assets/cards/*.jpg"],
  },
};

export default config;
