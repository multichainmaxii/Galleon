/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn by ImageResponse, never by a browser */
import type { Rarity } from "@/lib/items";
import { rng } from "@/lib/look";
import { STREET_NAME } from "@/components/ui/names";
import { capitals } from "./capitals";
import type { Card } from "./data";
import { Finish } from "./Finish";
import { EMBER, Ink, LAMP, dataUri, move, wire } from "./ink";
import { lane, tidy } from "./lane";
import { FOIL, coin, embers, frame, gem, gilded } from "./scene";
import { wizardArt, wizardBox } from "./wizard";

export const CARD_SIZE = { width: 1200, height: 675 };
const W = CARD_SIZE.width, H = CARD_SIZE.height, FEET = 612, EYE = 352, WAY = 318;
const PANEL = { x: 664, y: 62, w: 486, h: 552 };

/** The lane never changes with the wizard, only with the hour they are seen, so it is drawn once. */
let street: string | null = null;
const backdrop = () => { if (!street) { const k = new Ink(); street = dataUri(k.svg(W, H, tidy(lane(k, { w: W, h: H, x: WAY, y: EYE, lens: 560, half: 2.9, near: 3.4 })))); } return street; };

function figure(card: Card): string {
  const k = new Ink(), { left, right, up } = wizardBox(card.look, card.outfit), rich = card.rarity === "legendary";
  const size = Math.min(1.34, 590 / (left + right), 520 / up), x = Math.max(50 + left * size, Math.min(652 - right * size, 330));
  return dataUri(k.svg(W, H, k.glow(x + 30, FEET - up * size * 0.56, 330, "#c98a48", 0.4) + (rich ? k.glow(x - 40, FEET - 20, 300, EMBER, 0.34, 0.5) : "") + move(x, FEET, wizardArt(k, card.look, card.outfit), size) + (rich ? embers(k, W, H, rng(card.name)) : "")));
}
function plate(card: Card): string {
  const k = new Ink(), f = FOIL[card.rarity], { x, y, w, h } = PANEL, c = 20;
  const box = (q: number) => `M${x + q + c} ${y + q}H${x + w - q - c}L${x + w - q} ${y + q + c}V${y + h - q - c}L${x + w - q - c} ${y + h - q}H${x + q + c}L${x + q} ${y + h - q - c}V${y + q + c}Z`;
  let guilloche = ""; for (let i = 0; i < 16; i++) { let p = ""; for (let t = 0; t <= 60; t++) p += `${t ? "L" : "M"}${(x + 12 + ((w - 24) * t) / 60).toFixed(1)} ${(y + h * 0.5 + Math.sin(t * 0.21 + i * 0.4) * (h * 0.47) * Math.cos(i * 0.2)).toFixed(1)}`; guilloche += p; }
  return dataUri(k.svg(W, H, `<path d="${box(0)}" fill="${k.lin([[0, "#211913", 0.97], [0.5, "#14100d", 0.97], [1, "#0d0b0a", 0.98]])}" stroke="#050404" stroke-width="5"/>` + wire(guilloche, f.line, 0.7, 0.09)
    + `<path d="${box(4)}" fill="none" stroke="${k.along([[0, f.metal], [0.35, f.line], [0.7, f.metal], [1, "#3a2c1c"]], x, y, x + w, y + h)}" stroke-width="2.4"/><path d="${box(10)}" fill="none" stroke="${f.line}" stroke-width=".8" stroke-opacity=".4"/>` + frame(k, card.rarity, W, H)));
}
/** Text in the house capitals, as a picture the right size for a row. */
function Capitals({ text, size, from, to }: { text: string; size: number; from?: string; to?: string }) {
  const k = new Ink(), wide = Math.ceil(capitals(text, size).width + size * 0.3), tall = Math.ceil(size * 1.42);
  return <img src={dataUri(k.svg(wide, tall, gilded(k, text, size, { from, to }), `${-size * 0.12} ${-size * 1.16} ${wide} ${tall}`))} width={wide} height={tall} />;
}
const gemUri = (rarity: Rarity) => { const k = new Ink(), body = gem(k, rarity, 28); return dataUri(k.svg(60, 60, body, "-30 -30 60 60")); };
const coinUri = () => { const k = new Ink(), body = coin(k); return dataUri(k.svg(200, 200, body, "-100 -90 200 200")); };
const amount = (n: number) => n.toLocaleString("en-GB");
const fit = (text: string, size: number, room: number) => Math.min(size, (room / capitals(text, 100).width) * 100);

export function CardFace({ card }: { card: Card }) {
  const { items, rarity, burned, source } = card, f = FOIL[rarity], names = card.name.split(" "), room = PANEL.w - 76;
  const nameSize = Math.min(...names.map((n) => fit(n, 50, room)));
  const note = source === "unread" ? "The chain is slow to answer. Look again in a moment." : items.length ? "" : "Travelling light, with a whole street of shops ahead.";
  // Few things get more room each, so the list always looks full.
  const row = Math.min(52, 206 / Math.max(1, items.length)), layer = { position: "absolute", left: 0, top: 0 } as const, rule = "1px solid rgba(211,165,92,.22)";
  return (
    <div style={{ display: "flex", width: W, height: H, position: "relative", fontFamily: "Nunito", fontWeight: 700, color: "#e9dcc0", background: "#0a0908" }}>
      <img src={backdrop()} width={W} height={H} style={layer} />
      <img src={figure(card)} width={W} height={H} style={layer} />
      <Finish w={W} h={H} x={WAY + 20} y={EYE} dark={0.95} mist={0.3} />
      <img src={plate(card)} width={W} height={H} style={layer} />
      <div style={{ display: "flex", flexDirection: "column", position: "absolute", left: PANEL.x + 34, top: PANEL.y + 26, width: PANEL.w - 68, height: PANEL.h - 48 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Capitals text={STREET_NAME} size={16} from="#cdbb95" to="#a8946c" />
          <div style={{ display: "flex", padding: "2px 14px 3px", border: `1.5px solid ${f.line}`, borderRadius: 3, background: "rgba(5,4,4,.6)", color: f.text, fontSize: 16, fontWeight: 900, letterSpacing: 0.6 }}>{f.label}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 10, marginLeft: -4 }}>
          {names.map((n) => <Capitals key={n} text={n} size={nameSize} />)}
        </div>
        <div style={{ display: "flex", marginTop: 2, fontSize: 18, color: "#a8987a" }}>{card.short}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 12, flexGrow: 1 }}>
          {items.map((i) => (
            <div key={i.id} style={{ display: "flex", alignItems: "center", height: row, borderTop: rule }}>
              <img src={gemUri(i.rarity)} width={row * 0.34 + 13} height={row * 0.34 + 13} />
              <div style={{ display: "flex", marginLeft: 12, fontSize: Math.min(23, row * 0.58), fontWeight: 900, flexGrow: 1 }}>{i.name}</div>
              <div style={{ display: "flex", fontSize: 16, color: FOIL[i.rarity].text }}>{FOIL[i.rarity].label}</div>
            </div>
          ))}
          {note && <div style={{ display: "flex", fontSize: 21, lineHeight: 1.4, color: "#cdbb95", paddingTop: 12, borderTop: rule }}>{note}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", borderTop: rule, paddingTop: 11 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 14, fontWeight: 900, letterSpacing: 1.2, color: "#8fc9a6" }}>{source === "demo" ? "$GALLEON BURNED (DEMO)" : card.complete || burned === null ? "TOTAL $GALLEON BURNED" : "$GALLEON BURNED, AT LEAST"}</div>
            {burned === null ? <div style={{ display: "flex", fontSize: 28, fontWeight: 900, color: "#6df0a8" }}>Not read yet</div> : <Capitals text={amount(burned)} size={fit(amount(burned), 34, 250)} from="#d9ffe4" to="#35c47a" />}
          </div>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}>
            <img src={coinUri()} width={34} height={34} />
            <div style={{ display: "flex", marginLeft: 8, fontWeight: 900, fontSize: 18, color: LAMP }}>galleon.bond</div>
          </div>
        </div>
      </div>
      {source !== "chain" && (
        <div style={{ display: "flex", position: "absolute", left: 60, top: 585, transform: "rotate(-3deg)", padding: 3, borderRadius: 3, background: "#cdbb95", boxShadow: "0 5px 14px rgba(0,0,0,.7)" }}>
          <div style={{ display: "flex", padding: "2px 14px 3px", borderRadius: 2, border: "2px solid #6a2620", color: "#6a2620", fontWeight: 900, fontSize: 21, letterSpacing: 2 }}>{source === "demo" ? "DEMO WIZARD" : "NOT YET CHECKED"}</div>
        </div>
      )}
    </div>
  );
}
