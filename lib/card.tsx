import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const CARD = { width: 1200, height: 630 };
export const INK = { gold: "#f9d976", goldDeep: "#e0a436", text: "#f5f0e6", muted: "#a3a2ad", bg: "#05060a" };

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

type CardFont = { name: string; data: Buffer; style: "normal" | "italic"; weight: 400 | 500 | 600 | 700 };
let fonts: Promise<CardFont[]> | undefined;
function loadFonts() {
  fonts ??= Promise.all([
    font("cinzel-latin-500-normal.woff"),
    font("cinzel-latin-700-normal.woff"),
    font("geist-sans-latin-400-normal.woff"),
    font("geist-sans-latin-600-normal.woff"),
    font("instrument-serif-latin-400-italic.woff"),
  ]).then(([cinzel, cinzelBold, geist, geistBold, italic]) => [
    { name: "Cinzel", data: cinzel, style: "normal", weight: 500 },
    { name: "Cinzel", data: cinzelBold, style: "normal", weight: 700 },
    { name: "Geist", data: geist, style: "normal", weight: 400 },
    { name: "Geist", data: geistBold, style: "normal", weight: 600 },
    { name: "Serif", data: italic, style: "italic", weight: 400 },
  ]);
  return fonts;
}

/**
 * The shared frame for share cards: midnight, a wash of the verdict's colour, wordmark.
 * `body` must be a single flex element; the renderer does not lay out fragments.
 */
export async function card(eyebrow: string, body: React.ReactElement, footer: string, tone = "rgba(224,164,54,.34)") {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "52px 64px 48px",
          backgroundColor: INK.bg,
          backgroundImage: `radial-gradient(ellipse at 50% 46%, ${tone} 0%, rgba(5,6,10,0) 62%)`,
          color: INK.text,
          fontFamily: "Geist",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Cinzel", fontWeight: 700, fontSize: 34, letterSpacing: 9 }}>GALLEON</div>
          <div style={{ display: "flex", fontSize: 20, letterSpacing: 5, color: INK.gold, textTransform: "uppercase" }}>{eyebrow}</div>
        </div>
        {body}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 20, color: INK.muted }}>
          <div style={{ display: "flex" }}>{footer}</div>
          <div style={{ display: "flex", letterSpacing: 4, textTransform: "uppercase" }}>The Goblin Bank of Solana</div>
        </div>
      </div>
    ),
    { ...CARD, fonts: await loadFonts(), headers: { "cache-control": "public, max-age=300" } },
  );
}
