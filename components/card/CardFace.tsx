/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn by ImageResponse, never by a browser */
import { STREET_NAME } from "@/components/ui/names";
import { ITEM_BY_ID, RARITY } from "@/lib/items";
import type { ReactNode } from "react";
import type { Card } from "./data";
import { fitting } from "./fonts";

export const CARD_SIZE = { width: 1200, height: 675 };
/** The same inks as app/globals.css. Green is for what was burned and nothing else. */
const TEXT = "#ece2cb", SOFT = "#c9bea8", GREEN = "#5fdc9a", SLIP = "#d9c9a3", INK = "#0c120e";
/** Words keep to the dark side of the lane, clear of the wand hand. */
const LEFT = 60, ROOM = 500;
const amount = (n: number) => n.toLocaleString("en-GB");

/** A still from the lane with its words set straight on the picture. The dusk behind them is laid on the picture, never on the letters. */
export function Still({ art, width, height, children }: { art: string; width: number; height: number; children: ReactNode }) {
  const all = { position: "absolute", left: 0, top: 0, width, height } as const;
  return (
    <div style={{ display: "flex", position: "relative", width, height, overflow: "hidden", background: "#0e0d0c", color: TEXT, fontFamily: "Ysabeau", fontWeight: 600 }}>
      <img src={art} width={CARD_SIZE.width} height={CARD_SIZE.height} style={{ position: "absolute", left: 0, top: (height - CARD_SIZE.height) / 2 }} />
      <div style={{ display: "flex", ...all, backgroundImage: "linear-gradient(90deg, rgba(9,10,13,.62), rgba(9,10,13,.5) 30%, rgba(9,10,13,0) 50%)" }} />
      <div style={{ display: "flex", ...all, backgroundImage: "linear-gradient(0deg, rgba(9,10,13,.74), rgba(9,10,13,0) 44%)" }} />
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", position: "absolute", left: LEFT, top: 46, width: ROOM + 40, height: height - 46 - 44 }}>{children}</div>
      <div style={{ display: "flex", position: "absolute", right: 48, bottom: 44, fontWeight: 700, fontSize: 32, lineHeight: 1.15 }}>galleon.bond</div>
    </div>
  );
}
export const Title = ({ lines, most = 118 }: { lines: string[]; most?: number }) => {
  const size = fitting(lines, most, ROOM);
  return <div style={{ display: "flex", flexDirection: "column", marginLeft: -size * 0.03, fontFamily: "Caslon", fontWeight: 500, fontSize: size, lineHeight: 0.95, letterSpacing: -size * 0.012 }}>{lines.map((l) => <div key={l} style={{ display: "flex" }}>{l}</div>)}</div>;
};
/** The paper slip the site uses for "Demo mode". */
const Slip = ({ children }: { children: string }) => <div style={{ display: "flex", marginLeft: 22, padding: "3px 14px 6px", background: SLIP, color: INK, fontWeight: 700, fontSize: 29, lineHeight: 1.2 }}>{children}</div>;

export function CardFace({ card, art }: { card: Card; /** The wizard in the lane, from picture.ts, as a data address. */ art: string }) {
  const { items, rarity, burned, source, outfit } = card, guild = outfit.guild && ITEM_BY_ID.get(outfit.guild)?.name.split(" ")[0];
  const standing = source === "unread" ? card.short : items.length ? `${RARITY[rarity].label} wizard` : "New to the Row", number = burned ? amount(burned) : "", coin = source === "demo" ? "pretend $GALLEON" : "$GALLEON";
  return (
    <Still art={art} {...CARD_SIZE}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <div style={{ display: "flex", fontFamily: "Caslon", fontWeight: 500, fontSize: 38, lineHeight: 1 }}>{STREET_NAME}</div>
        {source === "demo" ? <Slip>Demo wizard</Slip> : source === "unread" ? <Slip>Not checked yet</Slip> : <div style={{ display: "flex", marginLeft: 20, fontSize: 28, color: SOFT }}>{card.short}</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Title lines={card.name.split(" ")} />
        <div style={{ display: "flex", marginTop: 24, fontSize: 34, lineHeight: 1.15 }}>{guild ? `${standing}, ${guild} guild` : standing}</div>
        {number && <div style={{ display: "flex", marginTop: 20, fontFamily: "Caslon", fontWeight: 500, fontSize: fitting([number], 84, ROOM), lineHeight: 1, color: GREEN }}>{number}</div>}
        <div style={{ display: "flex", marginTop: number ? 2 : 10, fontSize: 32, lineHeight: 1.15, color: SOFT }}>{burned === null ? "$GALLEON burns not read yet" : burned ? `${coin} burned${card.complete ? "" : ", at least"}` : "No $GALLEON burned yet"}</div>
      </div>
    </Still>
  );
}
