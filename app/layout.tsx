import type { Metadata, Viewport } from "next";
import "@fontsource/spicy-rice/latin-400.css";
import "@fontsource-variable/nunito/wght.css";
import "@fontsource/dm-mono/latin-500.css";
import "./globals.css";
import { CaBar, Footer, Nav } from "@/components/Chrome";
import { Whoosh } from "@/components/Whoosh";
import { getRates } from "@/lib/rates";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Galleon — The Goblin Bank of Solana", template: "%s — Galleon" },
  description:
    "Count your gold. Catch the fakes. See what any Solana wallet is worth in Galleons, Sickles and Knuts, and test any token for the marks of leprechaun gold.",
  openGraph: { siteName: "Galleon", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#3b1a8a", colorScheme: "light" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const rates = await getRates();
  return (
    <html lang="en-GB" suppressHydrationWarning>
      <body>
        <CaBar />
        <Nav rates={rates} />
        <main>{children}</main>
        <Footer />
        <Whoosh />
      </body>
    </html>
  );
}
