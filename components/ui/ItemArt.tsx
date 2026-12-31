"use client";
/** A painted study of everything on sale, from the same hand as the trading cards. The real thing appears in 3D when tried on. */
import { useId, useMemo } from "react";
import { badgeArt, hatArt, petArt, wandArt } from "@/components/card/gear";
import { Ink, move } from "@/components/card/ink";
import { hangingArt } from "@/components/card/wizard";
import { GUILD_COLORS, ITEM_BY_ID } from "@/lib/items";

/** Each piece posed to fill a 100 by 100 square. */
function pose(k: Ink, id: string): string {
  switch (ITEM_BY_ID.get(id)?.slot) {
    case "wand": return `<g transform="translate(50 50) rotate(38) scale(.45) translate(0 70)">${wandArt(k, id)}</g>`;
    case "pet": return id === "pet-moonmoth" ? move(50, 52, petArt(k, id), 0.52) : move(id === "pet-clinkling" ? 46 : 50, 95, petArt(k, id), id === "pet-dragon" ? 0.58 : id === "pet-toad" ? 0.76 : 0.66);
    case "hat": return id === "hat-comet" ? move(45, 72, hatArt(k, id, 30)) : move(46, 87, hatArt(k, id, 27));
    case "guild": return move(50, 50, badgeArt(k, id, GUILD_COLORS[id]), 1.45);
    case "scarf": return move(45, 262, hangingArt(k, id), 0.74);
    case "robe": return move(50, 97, hangingArt(k, id), 0.265);
    default: return "";
  }
}
export function ItemArt({ id, size = 64 }: { id: string; size?: number }) {
  const name = useId().replace(/\W/g, "");
  const drawn = useMemo(() => { const k = new Ink(`i${name}`), body = pose(k, id); return { __html: k.wrap(body) }; }, [id, name]);
  return <svg className="item-art" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={drawn} />;
}
