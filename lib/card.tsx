import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const CARD = { width: 1200, height: 630 };

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

let fonts: Promise<{ name: string; data: Buffer; style: "normal" | "italic"; weight: 400 }[]> | undefined;
function loadFonts() {
  fonts ??= Promise.all([
    font("im-fell-english-latin-400-normal.woff"),
    font("im-fell-english-latin-400-italic.woff"),
    font("im-fell-english-sc-latin-400-normal.woff"),
    font("eb-garamond-latin-500-normal.woff"),
  ]).then(([fell, fellItalic, caps, garamond]) => [
    { name: "Fell", data: fell, style: "normal" as const, weight: 400 as const },
    { name: "Fell", data: fellItalic, style: "italic" as const, weight: 400 as const },
    { name: "Caps", data: caps, style: "normal" as const, weight: 400 as const },
    { name: "Garamond", data: garamond, style: "normal" as const, weight: 400 as const },
  ]);
  return fonts;
}

const GOLD = "#c8a24c";
const BONE = "#e9e1cc";

/**
 * The shared frame for share cards: vault green, double gold rule, wordmark.
 * `body` must be a single flex element; the renderer does not lay out fragments.
 */
export async function card(eyebrow: string, body: React.ReactElement, footer: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 22,
          background: "radial-gradient(circle at 50% 0%, #1d3329 0%, #0a0e0c 70%)",
          color: BONE,
          fontFamily: "Garamond",
        }}
      >
        <div style={{ flex: 1, display: "flex", padding: 6, border: `2px solid ${GOLD}` }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "34px 48px 30px",
              border: "1px solid rgba(200,162,76,.45)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <div style={{ display: "flex", fontFamily: "Fell", fontSize: 44 }}>Galleon</div>
              <div style={{ display: "flex", fontFamily: "Caps", fontSize: 24, letterSpacing: 5, color: GOLD }}>{eyebrow}</div>
            </div>
            {body}
            <div style={{ display: "flex", justifyContent: "center", fontFamily: "Caps", fontSize: 22, letterSpacing: 4, color: "#a9a590" }}>
              {footer}
            </div>
          </div>
        </div>
      </div>
    ),
    { ...CARD, fonts: await loadFonts(), headers: { "cache-control": "public, max-age=300" } },
  );
}

export const cardStyles = { GOLD, BONE };
