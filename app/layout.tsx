import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "@fontsource/cormorant-sc/latin-600.css"; // not for the page: the name tags in the 3D street are lettered in it (three/crowd.ts)
import "./styles/wear.css";
import "./globals.css";
import "./styles/shop.css";
import "./styles/rooms.css";
import "./styles/self.css";
import { siteUrl, STREET } from "@/lib/site";

// Fontsource files through next/font: every weight here is on the first screen, so they are preloaded, and the stand-ins are cut to the same measure so nothing jumps.
const caslon = localFont({ variable: "--font-caslon", adjustFontFallback: "Times New Roman", src: [
  { path: "../node_modules/@fontsource/libre-caslon-condensed/files/libre-caslon-condensed-latin-500-normal.woff2", weight: "500" },
  { path: "../node_modules/@fontsource/libre-caslon-condensed/files/libre-caslon-condensed-latin-600-normal.woff2", weight: "600" },
] });
const ysabeau = localFont({ variable: "--font-ysabeau", adjustFontFallback: "Arial", src: [
  { path: "../node_modules/@fontsource/ysabeau-office/files/ysabeau-office-latin-600-normal.woff2", weight: "600" },
  { path: "../node_modules/@fontsource/ysabeau-office/files/ysabeau-office-latin-700-normal.woff2", weight: "700" },
] });
const spline = localFont({ variable: "--font-spline", adjustFontFallback: false, src: "../node_modules/@fontsource/spline-sans-mono/files/spline-sans-mono-latin-400-normal.woff2" });

const description = "A living 3D wizard street at dusk. Build your wizard, meet the shopkeepers and burn $GALLEON for wands, pets and finery.";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${STREET} | $GALLEON`, template: `%s | ${STREET}` },
  description,
  applicationName: STREET,
  openGraph: { title: STREET, description, siteName: STREET, type: "website", url: "/" },
  twitter: { card: "summary_large_image", site: "@GalleonBank", creator: "@GalleonBank", title: STREET, description },
};
export const viewport: Viewport = { themeColor: "#0e0d0c", width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "dark" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-GB" className={`${caslon.variable} ${ysabeau.variable} ${spline.variable}`}><body>{children}</body></html>;
}
