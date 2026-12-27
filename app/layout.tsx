import type { Metadata, Viewport } from "next";
import "@fontsource/im-fell-english/400.css";
import "@fontsource/im-fell-english/400-italic.css";
import "@fontsource/im-fell-english-sc/400.css";
import "@fontsource-variable/eb-garamond/wght.css";
import "@fontsource-variable/eb-garamond/wght-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./globals.css";
import { Footer, Masthead } from "@/components/Chrome";
import { getRates } from "@/lib/rates";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Galleon — The Goblin Bank of Solana", template: "%s — Galleon" },
  description:
    "A counting house and an assay office for Solana. See what your wallet is worth in Galleons, Sickles and Knuts, and test any coin for the marks of leprechaun gold.",
  openGraph: { siteName: "Galleon", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#0a0e0c", colorScheme: "dark" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const rates = await getRates();
  return (
    <html lang="en-GB">
      <body>
        <Masthead rates={rates} />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
