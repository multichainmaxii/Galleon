import type { Metadata, Viewport } from "next";
import "@fontsource/pirata-one/latin-400.css";
import "@fontsource/nothing-you-could-do/latin-400.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "@fontsource/cormorant-garamond/latin-700.css";
import "./globals.css";
import "./toys.css";
import { CaBar, Footer, Nav } from "@/components/Chrome";
import { Motion } from "@/components/Motion";
import { InkDefs } from "@/components/Ornaments";
import { Ride } from "@/components/Ride";
import { SoundToggle } from "@/components/SoundToggle";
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

export const viewport: Viewport = { themeColor: "#080504", colorScheme: "dark" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const rates = await getRates();
  return (
    <html lang="en-GB" suppressHydrationWarning>
      <body>
        {/* Marks the page as scripted before first paint, so reveal-on-scroll never hides content without JavaScript. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <link rel="preload" href="/art/chamber.webp" as="image" type="image/webp" />
        <InkDefs />
        <CaBar />
        <Nav rates={rates} />
        <main>{children}</main>
        <Footer />
        <Motion />
        <SoundToggle />
        <Ride />
      </body>
    </html>
  );
}
