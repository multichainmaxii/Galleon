/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn by ImageResponse, never by a browser */
import { ImageResponse } from "next/og";
import { cardFonts } from "@/components/card/fonts";
import { Ink, dataUri, move } from "@/components/card/ink";
import { coin, scene } from "@/components/card/scene";
import { wizardArt } from "@/components/card/wizard";
import type { Look, Outfit } from "@/lib/look";

export const alt = "Emberwick Row: three cheerful wizards on a crooked lantern-lit street at dusk";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const cast: [x: number, y: number, scale: number, look: Look, outfit: Outfit][] = [
  [196, 596, 0.86, { body: 1, skin: 3, hair: 5, hairColor: 6, face: 5, robe: 2 }, { hat: "hat-lantern", wand: "wand-emberheart", robe: "robe-tidesilk" }],
  [990, 596, 0.86, { body: 3, skin: 1, hair: 0, hairColor: 2, face: 4, robe: 3 }, { hat: "hat-crumple", pet: "pet-dragon", guild: "guild-stormwhale" }],
  [560, 612, 0.86, { body: 2, skin: 4, hair: 2, hairColor: 5, face: 0, robe: 5 }, { wand: "wand-firstlight", pet: "pet-owl", scarf: "scarf-candy", guild: "guild-mossbear" }],
];
export default async function Image() {
  const k = new Ink(), { width: w, height: h } = size;
  const art = scene(k, { w, h, ground: 480, focus: 560, whaleAt: [1040, 120, 0.8], moonAt: [130, 118, 58], houses: [[60, 180, 200, 0, -0.6], [336, 150, 170, 4, 0.5], [820, 160, 180, 2, -0.5], [1130, 190, 210, 1, 0.7]] })
    + k.glow(600, 170, 420, "#3a1488", 0.95) + cast.map(([x, y, s, look, outfit]) => move(x, y, wizardArt(k, look, outfit), s)).join("");
  const mark = new Ink(), body = coin(mark), shadow = "0 3px 0 #ff9a2e, 0 6px 0 #c2417a, 0 12px 0 #210b45";
  return new ImageResponse(
    <div style={{ display: "flex", width: w, height: h, position: "relative" }}>
      <img src={dataUri(k.svg(w, h, art))} width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", position: "absolute", left: 0, top: 74, width: w, color: "#fff6dc", fontFamily: "Bagel" }}>
        <div style={{ display: "flex", fontSize: 104, lineHeight: 1, textShadow: shadow, transform: "rotate(-2deg)" }}>Emberwick Row</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 20, padding: "5px 24px 7px 10px", borderRadius: 40, background: "#210b45", fontSize: 30, color: "#ffc53d" }}>
          <img src={dataUri(mark.svg(210, 210, body, "-105 -103 210 210"))} width={46} height={46} style={{ marginRight: 10 }} />galleon.bond
        </div>
      </div>
    </div>, { ...size, fonts: await cardFonts() });
}
