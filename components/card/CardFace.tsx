/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn by ImageResponse, never by a browser */
import { RARITY, type Rarity } from "@/lib/items";
import type { Card } from "./data";
import { Ink, d, dataUri, mix, move } from "./ink";
import { FOIL, coin, frame, gem, scene, sheen } from "./scene";
import { wizardArt, wizardBox } from "./wizard";

export const CARD_SIZE = { width: 1200, height: 675 };
const W = CARD_SIZE.width, H = CARD_SIZE.height, FEET = 580;
const PANEL = { x: 640, y: 86, w: 500, h: 520 };

function backdrop(card: Card): string {
  const k = new Ink(), f = FOIL[card.rarity], { left, right, up } = wizardBox(card.look, card.outfit);
  const size = Math.min(1.32, 566 / (left + right), 498 / up), x = 44 + (580 - (left + right) * size) / 2 + left * size;
  const panel = d`M${PANEL.x + 34} ${PANEL.y}L${PANEL.x + PANEL.w - 34} ${PANEL.y}Q${PANEL.x + PANEL.w} ${PANEL.y} ${PANEL.x + PANEL.w} ${PANEL.y + 34}L${PANEL.x + PANEL.w} ${PANEL.y + PANEL.h - 34}Q${PANEL.x + PANEL.w} ${PANEL.y + PANEL.h} ${PANEL.x + PANEL.w - 34} ${PANEL.y + PANEL.h}L${PANEL.x + 34} ${PANEL.y + PANEL.h}Q${PANEL.x} ${PANEL.y + PANEL.h} ${PANEL.x} ${PANEL.y + PANEL.h - 34}L${PANEL.x} ${PANEL.y + 34}Q${PANEL.x} ${PANEL.y} ${PANEL.x + 34} ${PANEL.y}Z`;
  return k.svg(W, H, `<rect width="${W}" height="${H}" fill="#170a38"/>`
    + scene(k, { w: W, h: H, ground: 506, focus: 330, whaleAt: [500, 158, 0.72], moonAt: [150, 176, 62], houses: [[96, 168, 196, 0, -0.6], [566, 172, 218, 1, 0.7], [1150, 150, 230, 3, 0.4]] })
    + k.glow(x, FEET - up * size * 0.5, 330, f.gem, 0.42) + (card.rarity === "legendary" ? sheen(k, W, H) : "")
    + move(x, FEET, wizardArt(k, card.look, card.outfit), size)
    + `<path d="${panel}" fill="#12062e" opacity=".45" transform="translate(5 9)"/><path d="${panel}" fill="${k.lin([[0, mix(f.panel, "#5a35c0", 0.35), 0.97], [1, f.panel, 0.97]])}" stroke="${f.deep}" stroke-width="10"/><path d="${panel}" fill="none" stroke="${k.along(f.stops.map((s, i) => [i / (f.stops.length - 1), s]), PANEL.x, PANEL.y, PANEL.x + 200, PANEL.y + 160, true)}" stroke-width="5"/>`
    + frame(k, card.rarity, W, H));
}
const gemUri = (rarity: Rarity) => { const k = new Ink(); const body = gem(k, rarity, 24); return dataUri(k.svg(60, 60, body, "-30 -30 60 60")); };
const coinUri = () => { const k = new Ink(); const body = coin(k); return dataUri(k.svg(210, 210, body, "-105 -103 210 210")); };
const amount = (n: number) => n.toLocaleString("en-GB");

export function CardFace({ card }: { card: Card }) {
  const { items, rarity, burned, source } = card, tint = RARITY[rarity].color, names = card.name.split(" ");
  const longest = Math.max(...names.map((n) => n.length)), nameSize = Math.min(62, 790 / longest);
  const note = source === "unread" ? "The chain is slow to answer. Look again in a moment." : items.length ? "" : "Travelling light, with a whole Row of shops ahead.";
  // Few things get more room each, so the list always looks full.
  const row = Math.min(54, 198 / Math.max(1, items.length));
  return (
    <div style={{ display: "flex", width: W, height: H, position: "relative", fontFamily: "Nunito", fontWeight: 700, color: "#fff0d2" }}>
      <img src={dataUri(backdrop(card))} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />
      <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: PANEL.x + 32, top: PANEL.y + 22, width: PANEL.w - 64, height: PANEL.h - 42 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 18, fontWeight: 900, letterSpacing: 3, color: "#d9c6ff" }}>EMBERWICK ROW</div>
          <div style={{ display: "flex", padding: "3px 16px 4px", borderRadius: 20, background: tint, color: "#210b45", fontSize: 18, fontWeight: 900 }}>{RARITY[rarity].label}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 8, fontFamily: "Bagel", fontWeight: 400, fontSize: nameSize, lineHeight: 0.98, color: "#fff6dc", textShadow: "0 4px 0 #0d0426" }}>
          {names.map((n) => <div key={n} style={{ display: "flex" }}>{n}</div>)}
        </div>
        <div style={{ display: "flex", marginTop: 8, fontSize: 20, color: "#c9b3f5" }}>{card.short}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 12, flexGrow: 1 }}>
          {items.map((i) => (
            <div key={i.id} style={{ display: "flex", alignItems: "center", height: row, borderTop: "2px solid rgba(201,179,245,.16)" }}>
              <img src={gemUri(i.rarity)} width={row * 0.36 + 14} height={row * 0.36 + 14} />
              <div style={{ display: "flex", marginLeft: 11, fontSize: Math.min(26, row * 0.62), fontWeight: 900, flexGrow: 1 }}>{i.name}</div>
              <div style={{ display: "flex", fontSize: 17, color: RARITY[i.rarity].color }}>{RARITY[i.rarity].label}</div>
            </div>
          ))}
          {note && <div style={{ display: "flex", fontSize: 24, lineHeight: 1.35, color: "#d9c6ff", paddingTop: 10, borderTop: "2px solid rgba(201,179,245,.16)" }}>{note}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 16, fontWeight: 900, letterSpacing: 1.5, color: "#8ff0c4" }}>{source === "demo" ? "$GALLEON BURNED (DEMO)" : card.complete || burned === null ? "TOTAL $GALLEON BURNED" : "$GALLEON BURNED, AT LEAST"}</div>
            <div style={{ display: "flex", fontFamily: "Bagel", fontWeight: 400, fontSize: 40, lineHeight: 1.05, color: "#5dffa6" }}>{burned === null ? "Not read yet" : amount(burned)}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center" }}>
            <img src={coinUri()} width={40} height={40} />
            <div style={{ display: "flex", marginLeft: 6, fontFamily: "Bagel", fontWeight: 400, fontSize: 23, color: "#ffc53d" }}>galleon.bond</div>
          </div>
        </div>
      </div>
      {source !== "chain" && (
        <div style={{ display: "flex", position: "absolute", left: 62, top: 584, transform: "rotate(-5deg)", padding: 4, borderRadius: 14, background: "#fff0d2", boxShadow: "0 5px 0 rgba(23,10,56,.55)" }}>
          <div style={{ display: "flex", padding: "1px 16px 4px", borderRadius: 10, border: "4px solid #d92f5c", color: "#d92f5c", fontFamily: "Bagel", fontWeight: 400, fontSize: 28, letterSpacing: 1 }}>{source === "demo" ? "DEMO WIZARD" : "NOT YET CHECKED"}</div>
        </div>
      )}
    </div>
  );
}
