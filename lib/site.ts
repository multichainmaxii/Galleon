export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

/** The house coin, struck on pump.fun. Hardcoded so the home page can show it without configuration. */
export const HOUSE_TOKEN = {
  symbol: "GALLEON",
  mint: "8kXFZtSTpWkWJsxB4yXh6y23d28psRma54wEPjXKpump",
  pump: "https://pump.fun/coin/8kXFZtSTpWkWJsxB4yXh6y23d28psRma54wEPjXKpump",
  x: "https://x.com/GalleonBank",
} as const;

/** Community links, shown in the footer once they are set. */
export const LINKS = {
  x: process.env.NEXT_PUBLIC_X_URL || "",
  telegram: process.env.NEXT_PUBLIC_TELEGRAM_URL || "",
};
