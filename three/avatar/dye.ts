/** The choices in lib/look.ts are bright paint-box colours. Here they become things that grow, get dyed, and fade. */
import { Color, SRGBColorSpace, type ColorRepresentation } from "three";
import { clamp } from "./sculpt";

export type Dye = "wool" | "hair" | "skin" | "eye" | "herald";
const hsl = { h: 0, s: 0, l: 0 };
/** Same hue, in the strength a natural pigment could reach. */
export function dye(paint: ColorRepresentation, kind: Dye): Color {
  const c = new Color(paint);
  c.getHSL(hsl, SRGBColorSpace);
  const { h, s, l } = hsl;
  const [S, L] = kind === "wool" ? [0.07 + 0.18 * s, 0.1 + 0.26 * l]
    : kind === "hair" ? l > 0.85 ? [0.05, 0.56] : [h < 0.14 ? 0.14 + 0.3 * s : 0.07 + 0.2 * s, 0.02 + 0.56 * l]
    : kind === "skin" ? (h > 0.2 && h < 0.6 ? [s * 0.27, l * 0.72] : [0.3 + 0.1 * s, 0.07 + 0.75 * l])
    : kind === "eye" ? [0.12 + s * 0.4, l * 0.8]
    : [0.12 + 0.24 * s, l > 0.85 ? l * 0.72 : 0.05 + 0.44 * l];
  // Violet and magenta were never this strong before chemistry.
  const rare = kind !== "eye" && h > 0.66 && h < 0.92 ? 0.62 : 1;
  return c.setHSL(h, clamp(S * rare), clamp(L), SRGBColorSpace);
}
/** Old metal and natural stuff used all over the wardrobe. */
export const STUFF = { brass: "#a87b3c", gold: "#b98a42", iron: "#3a3c40", linen: "#a99c82", parchment: "#b8a884", horn: "#7d6446", oxblood: "#4e2622", tan: "#6a4730", saddle: "#4b3122", pitch: "#17130f", ink: "#1c2230" } as const;

/** Somebody who is not a wizard. Residents only: players choose from lib/look.ts. */
export type Folk = { folk?: "goblin" };
