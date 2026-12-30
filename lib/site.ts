export const TOKEN = {
  symbol: "GALLEON",
  mint: "8kXFZtSTpWkWJsxB4yXh6y23d28psRma54wEPjXKpump",
  program: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
  decimals: 6,
  /** pump.fun struck exactly one billion and gave up the mint authority, so burned = this minus supply. */
  struck: 1_000_000_000,
  buy: "https://pump.fun/coin/8kXFZtSTpWkWJsxB4yXh6y23d28psRma54wEPjXKpump",
} as const;

export const X_URL = "https://x.com/GalleonBank";
export const STREET = "Emberwick Row";

/** Real burns need this exact value. Anything else, or nothing, is demo mode. */
export const LIVE = process.env.NEXT_PUBLIC_LIVE_BURNS === "true";
/** On-chain owls need live burns too. Otherwise owls stay on this device. */
export const LIVE_OWLS = LIVE && process.env.NEXT_PUBLIC_LIVE_OWLS === "true";

export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
