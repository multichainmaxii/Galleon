import type { NextConfig } from "next";

const FONTS = ["./assets/fonts/*.woff"];

const config: NextConfig = {
  // The share cards and icons are drawn on the server and read their fonts from /assets at runtime.
  outputFileTracingIncludes: {
    "/vault/[address]/card": FONTS,
    "/assay/[mint]/card": FONTS,
    "/icon": FONTS,
    "/apple-icon": FONTS,
    "/opengraph-image": FONTS,
  },
};

export default config;
