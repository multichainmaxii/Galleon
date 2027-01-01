/** A photograph of everything on sale, taken from the real 3D models by scripts/bake-items.mjs. */
import type { CSSProperties } from "react";
import { ITEM_BY_ID, type Item } from "@/lib/items";

/** Where each thing ends inside its picture: how far down, and from where to where across. bake-items.mjs prints these. */
const FOOT: Record<string, [down: number, from?: number, to?: number]> = {
  "wand-bramble": [0.77], "wand-toffee": [0.82], "wand-tidebell": [0.773], "wand-stormfork": [0.92], "wand-emberheart": [0.813], "wand-firstlight": [0.82],
  "pet-owl": [0.944, 0.302, 0.775], "pet-cat": [0.942, 0.146, 0.842], "pet-toad": [0.817, 0.056, 0.908], "pet-clinkling": [0.95, 0.087, 0.7], "pet-dragon": [0.908, 0.165, 0.696],
  "hat-crumple": [0.771, 0.056, 0.946], "hat-lantern": [0.852, 0.035, 0.973], "hat-comet": [0.698, 0.106, 0.894],
};
/** Pets and hats rest on the floor. Wands, clothes on their hangers and the moth hang in the light. */
export const stands = ({ id }: Item) => FOOT[id]?.[1] !== undefined || undefined;
export const lie = (id: string) => { const [down, from, to] = FOOT[id] ?? [1]; return { "--foot": down, "--from": from, "--to": to } as CSSProperties; };

/**
 * Plain, it fills a square of `size`. "wide" gives a wand its own long shape, `size` across; everything else stays square.
 * "thumb" is the small print, where wands lie corner to corner. Small sizes get it anyway.
 */
export function ItemArt({ id, size = 64, shape }: { id: string; size?: number; shape?: "wide" | "thumb" }) {
  const item = ITEM_BY_ID.get(id), wide = shape === "wide" && item?.slot === "wand", thumb = shape === "thumb" || (!shape && size <= 64), height = wide ? Math.round((size * 300) / 720) : size;
  // A burn can name something this build does not know yet: keep its place.
  if (!item) return <span className="item-art" aria-hidden="true" style={{ display: "inline-block", width: size, height: size }} />;
  // Decoded with the paint, not after it: behind a street that never stops moving, the browser keeps putting late decodes off and the window stays empty.
  return <img className="item-art" src={`/items/${thumb ? "thumb/" : ""}${id}.webp`} width={size} height={height} alt="" loading="lazy" decoding="sync" draggable={false} style={{ objectFit: "contain" }} />;
}
