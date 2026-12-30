import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/bagel-fat-one/latin-400.css";
import "@fontsource/nunito/latin-600.css";
import "@fontsource/nunito/latin-800.css";
import "@fontsource/dm-mono/latin-400.css";
import "./globals.css";
import { siteUrl, STREET } from "@/lib/site";

const description = "A living 3D wizard street at dusk. Build a chunky wizard, meet the shopkeepers and burn $GALLEON for wands, pets and finery.";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${STREET} | $GALLEON`, template: `%s | ${STREET}` },
  description,
  applicationName: STREET,
  openGraph: { title: STREET, description, siteName: STREET, type: "website", url: "/" },
  twitter: { card: "summary_large_image", site: "@GalleonBank", creator: "@GalleonBank", title: STREET, description },
};
export const viewport: Viewport = { themeColor: "#1d1250", width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-GB"><body>{children}</body></html>;
}
