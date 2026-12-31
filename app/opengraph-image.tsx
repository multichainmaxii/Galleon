/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn by ImageResponse, never by a browser */
import { ImageResponse } from "next/og";
import { Finish } from "@/components/card/Finish";
import { cardFonts } from "@/components/card/fonts";
import { EMBER, Ink, LAMP, dataUri, move } from "@/components/card/ink";
import { lane, tidy } from "@/components/card/lane";
import { coin, frame, gilded } from "@/components/card/scene";
import { wizardArt } from "@/components/card/wizard";
import type { Look, Outfit } from "@/lib/look";

export const alt = "Emberwick Row at dusk: three wizards on wet cobbles under iron lanterns, with green fire at the end of the lane";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const cast: [x: number, y: number, scale: number, look: Look, outfit: Outfit][] = [
  [262, 596, 0.86, { body: 1, skin: 3, hair: 5, hairColor: 4, face: 5, robe: 1 }, { hat: "hat-lantern", wand: "wand-emberheart" }],
  [930, 596, 0.86, { body: 3, skin: 1, hair: 0, hairColor: 1, face: 4, robe: 3 }, { hat: "hat-crumple", pet: "pet-owl" }],
  [588, 606, 0.76, { body: 2, skin: 4, hair: 2, hairColor: 0, face: 0, robe: 0 }, { wand: "wand-firstlight", pet: "pet-dragon", scarf: "scarf-candy" }],
];
export default async function Image() {
  const { width: w, height: h } = size, k = new Ink(), art = lane(k, { w, h, x: 600, y: 372, lens: 600, half: 3.2, signs: false });
  const top = new Ink(), people = top.glow(600, 520, 420, "#c98a48", 0.3, 0.5) + cast.map(([x, y, s, look, outfit]) => move(x, y, wizardArt(top, look, outfit), s)).join("");
  const over = new Ink(), title = over.lin([[0, "#050608", 0.92], [0.7, "#050608", 0.5], [1, "#050608", 0]]);
  const words = `<rect width="${w}" height="250" fill="${title}"/>` + over.glow(600, 140, 460, "#6a4a24", 0.35, 0.3) + move(600, 146, gilded(over, "Emberwick Row", 84, { middle: true })) + frame(over, "legendary", w, h);
  const mark = new Ink(), body = coin(mark), all = { position: "absolute", left: 0, top: 0 } as const;
  return new ImageResponse(
    <div style={{ display: "flex", width: w, height: h, position: "relative", background: "#0a0908" }}>
      <img src={dataUri(k.svg(w, h, tidy(art)))} width={w} height={h} style={all} />
      <img src={dataUri(top.svg(w, h, people))} width={w} height={h} style={all} />
      <Finish w={w} h={h} x={600} y={372} dark={0.9} mist={0.35} />
      <img src={dataUri(over.svg(w, h, words))} width={w} height={h} style={all} />
      <div style={{ display: "flex", ...all, top: 170, width: w, justifyContent: "center", alignItems: "center", fontFamily: "Nunito", fontWeight: 900, fontSize: 25, color: LAMP }}>
        <img src={dataUri(mark.svg(200, 200, body, "-100 -90 200 200"))} width={36} height={36} style={{ marginRight: 11 }} />galleon.bond<div style={{ display: "flex", marginLeft: 14, color: EMBER }}>burn $GALLEON</div>
      </div>
    </div>, { ...size, fonts: await cardFonts() });
}
