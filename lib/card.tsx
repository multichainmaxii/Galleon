import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const CARD = { width: 1200, height: 630 };
export const INK = { ink: "#2a1245", gold: "#ffc93c", amber: "#f59e0b", cream: "#fff3d6", paper: "#fffaf0", mint: "#7af0b0", emerald: "#18c46e", violet: "#6d3be0", lilac: "#b79cff", muted: "#6b5a8c" };

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

type CardFont = { name: string; data: Buffer; style: "normal"; weight: 400 | 500 | 700 | 900 };
let fonts: Promise<CardFont[]> | undefined;
export function loadFonts() {
  fonts ??= Promise.all([font("spicy-rice-latin-400-normal.woff"), font("nunito-latin-700-normal.woff"), font("nunito-latin-900-normal.woff"), font("dm-mono-latin-500-normal.woff")]).then(([display, body, heavy, mono]) => [
    { name: "Display", data: display, style: "normal", weight: 400 },
    { name: "Body", data: body, style: "normal", weight: 700 },
    { name: "Body", data: heavy, style: "normal", weight: 900 },
    { name: "Mono", data: mono, style: "normal", weight: 500 },
  ]);
  return fonts;
}

/** The house coin, drawn with nothing but gradients, at any size. */
export function Coin({ size }: { size: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: size,
        border: `${Math.max(2, size * 0.055)}px solid ${INK.ink}`,
        backgroundImage: `linear-gradient(145deg, #fff3b0 0%, ${INK.gold} 45%, ${INK.amber} 100%)`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: size * 0.74,
          height: size * 0.74,
          borderRadius: size,
          border: `${Math.max(1, size * 0.03)}px solid rgba(42,18,69,.35)`,
          fontFamily: "Display",
          fontSize: size * 0.56,
          color: INK.ink,
        }}
      >
        G
      </div>
    </div>
  );
}

const FOIL = "linear-gradient(120deg, #7af0b0 0%, #58b8ff 18%, #b79cff 36%, #ff6fb5 54%, #ffc93c 72%, #7af0b0 90%, #58b8ff 100%)";
const sparkle = (left: number, top: number, size: number, colour: string) => (
  <div style={{ position: "absolute", left, top, width: size, height: size, display: "flex", transform: "rotate(45deg)", backgroundColor: colour, borderRadius: size * 0.2 }} />
);
const stripe = (left: number, opacity: number, width = 90) => (
  <div style={{ position: "absolute", left, top: -200, width, height: 1100, display: "flex", transform: "rotate(24deg)", backgroundImage: `linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,${opacity}) 50%, rgba(255,255,255,0) 100%)` }} />
);

/**
 * A collectible trading card: a rainbow foil rim, an art window on the left, the figures on the right.
 * `art` and `body` must each be a single flex element; the renderer does not lay out fragments.
 */
export async function card({ name, kind, tone, art, body, footer }: { name: string; kind: string; tone: [string, string]; art: React.ReactElement; body: React.ReactElement; footer: string }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: 16, backgroundImage: FOIL, fontFamily: "Body", fontWeight: 700, color: INK.ink }}>
        <div
          style={{
            position: "relative",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            padding: "20px 26px 18px",
            border: `7px solid ${INK.ink}`,
            borderRadius: 40,
            backgroundImage: "linear-gradient(160deg, #4a22b0 0%, #6d3be0 55%, #8b5cf6 100%)",
          }}
        >
          {stripe(120, 0.16)}
          {stripe(380, 0.1, 150)}
          {stripe(760, 0.18, 70)}
          {stripe(980, 0.12, 120)}
          {sparkle(1060, 96, 18, "#fff")}
          {sparkle(520, 560, 14, INK.mint)}
          {sparkle(470, 96, 11, INK.gold)}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center" }}>
              <Coin size={58} />
              <div style={{ display: "flex", marginLeft: 14, fontFamily: "Display", fontSize: 50, color: INK.gold }}>{name}</div>
            </div>
            <div style={{ display: "flex", padding: "8px 20px", fontFamily: "Display", fontSize: 26, color: INK.ink, backgroundColor: INK.mint, border: `4px solid ${INK.ink}`, borderRadius: 40 }}>{kind}</div>
          </div>

          <div style={{ flex: 1, display: "flex", marginTop: 16 }}>
            <div
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                width: 370,
                border: `6px solid ${INK.ink}`,
                borderRadius: 28,
                backgroundImage: `linear-gradient(170deg, ${tone[0]} 0%, ${tone[1]} 100%)`,
              }}
            >
              {stripe(40, 0.4, 60)}
              {stripe(210, 0.28, 110)}
              {art}
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", marginLeft: 20, padding: "18px 24px", backgroundColor: INK.paper, border: `6px solid ${INK.ink}`, borderRadius: 28 }}>{body}</div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12, fontSize: 21, color: INK.cream }}>
            <div style={{ display: "flex", fontFamily: "Mono", fontWeight: 500 }}>{footer}</div>
            <div style={{ display: "flex", fontFamily: "Display", fontSize: 24 }}>The Goblin Bank of Solana</div>
          </div>
        </div>
      </div>
    ),
    { ...CARD, fonts: await loadFonts(), headers: { "cache-control": "public, max-age=300" } },
  );
}

/** A square house-coin image for the browser tab and home screens. */
export async function coinIcon(size: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: size > 100 ? INK.violet : "transparent" }}>
        <Coin size={size > 100 ? size * 0.8 : size} />
      </div>
    ),
    { width: size, height: size, fonts: await loadFonts() },
  );
}
