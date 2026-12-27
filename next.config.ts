import type { NextConfig } from "next";

const YEAR = "public, max-age=31536000, immutable";

const config: NextConfig = {
  // The share-card routes read fonts and paintings from /assets at runtime.
  outputFileTracingIncludes: {
    "/vault/[address]/card": ["./assets/fonts/*.woff", "./assets/cards/*.jpg"],
    "/assay/[mint]/card": ["./assets/fonts/*.woff", "./assets/cards/*.jpg"],
  },
  async headers() {
    return [
      { source: "/art/:path*", headers: [{ key: "Cache-Control", value: YEAR }] },
      { source: "/logo.png", headers: [{ key: "Cache-Control", value: YEAR }] },
    ];
  },
};

export default config;
