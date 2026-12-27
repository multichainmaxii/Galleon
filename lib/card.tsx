import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const CARD = { width: 1200, height: 630 };
export const INK = { gold: "#f0cd7c", goldDeep: "#c9973f", text: "#ecdfc6", muted: "#b7a686", bg: "#0c0605" };

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

type CardFont = { name: string; data: Buffer; style: "normal" | "italic"; weight: 400 | 500 | 600 | 700 | 900 };
let fonts: Promise<CardFont[]> | undefined;
function loadFonts() {
  fonts ??= Promise.all([
    font("pirata-one-latin-400-normal.woff"),
    font("cormorant-garamond-latin-600-normal.woff"),
    font("cormorant-garamond-latin-500-italic.woff"),
  ]).then(([display, body, italic]) => [
    { name: "Display", data: display, style: "normal", weight: 400 },
    { name: "Body", data: body, style: "normal", weight: 600 },
    { name: "Body", data: italic, style: "italic", weight: 500 },
  ]);
  return fonts;
}

const paintings = new Map<string, Promise<string>>();
/** A painting from assets/cards, inlined: the renderer cannot fetch from our own server while it is rendering. */
function painting(name: string) {
  let data = paintings.get(name);
  if (!data) {
    data = readFile(join(process.cwd(), "assets/cards", `${name}.jpg`)).then((file) => `data:image/jpeg;base64,${file.toString("base64")}`);
    paintings.set(name, data);
  }
  return data;
}

const stud = (corner: Record<string, number>) => (
  <div style={{ position: "absolute", width: 14, height: 14, transform: "rotate(45deg)", backgroundColor: INK.goldDeep, display: "flex", ...corner }} />
);

/**
 * The shared frame for share cards: oxblood leather in a double bronze rule, lit with the verdict's colour.
 * `body` must be a single flex element; the renderer does not lay out fragments.
 */
export async function card(eyebrow: string, body: React.ReactElement, footer: string, tone = "rgba(240,170,70,.3)", art?: string) {
  const backdrop = art ? await painting(art).catch(() => undefined) : undefined;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: 22,
          backgroundColor: INK.bg,
          backgroundImage: `radial-gradient(ellipse at 50% 48%, ${tone} 0%, rgba(12,6,5,0) 64%), linear-gradient(180deg, #2a0c0c 0%, #140707 100%)`,
          color: INK.text,
          fontFamily: "Body",
        }}
      >
        {backdrop && (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img src={backdrop} width={CARD.width} height={CARD.height} style={{ position: "absolute", top: 0, left: 0 }} />
        )}
        {backdrop && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              display: "flex",
              backgroundImage: `radial-gradient(ellipse at 50% 50%, rgba(12,6,5,.78) 0%, rgba(12,6,5,.5) 70%), radial-gradient(ellipse at 50% 48%, ${tone} 0%, rgba(12,6,5,0) 64%)`,
            }}
          />
        )}
        <div
          style={{
            position: "relative",
            flex: 1,
            display: "flex",
            padding: 8,
            border: `2px solid ${INK.goldDeep}`,
          }}
        >
          {stud({ top: -8, left: -8 })}
          {stud({ top: -8, right: -8 })}
          {stud({ bottom: -8, left: -8 })}
          {stud({ bottom: -8, right: -8 })}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              padding: "30px 44px 28px",
              border: "1px solid rgba(201,151,63,.5)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", fontFamily: "Display", fontSize: 56, letterSpacing: 2, color: INK.gold }}>Galleon</div>
              <div style={{ display: "flex", fontFamily: "Display", fontSize: 30, letterSpacing: 2, color: INK.gold }}>{eyebrow}</div>
            </div>
            {body}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, color: INK.muted }}>
              <div style={{ display: "flex" }}>{footer}</div>
              <div style={{ display: "flex", fontFamily: "Display", fontSize: 26, letterSpacing: 2 }}>The Goblin Bank of Solana</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...CARD, fonts: await loadFonts(), headers: { "cache-control": "public, max-age=300" } },
  );
}
