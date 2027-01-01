/** The choices in lib/look.ts are bright paint-box colours. Here they become things that grow, get dyed, and fade. */
import { Color, SRGBColorSpace, type ColorRepresentation } from "three";
import { SKINS, type Look } from "@/lib/look";
import { clamp, mix } from "./sculpt";

export type Dye = "wool" | "hair" | "skin" | "eye" | "herald";
const hsl = { h: 0, s: 0, l: 0 };
/** Same hue, in the strength a natural pigment could reach. */
export function dye(paint: ColorRepresentation, kind: Dye): Color {
  const c = new Color(paint);
  c.getHSL(hsl, SRGBColorSpace);
  const { h, s, l } = hsl;
  const [S, L] = kind === "wool" ? [0.13 + 0.22 * s, 0.13 + 0.28 * l]
    : kind === "hair" ? l > 0.85 ? [0.05, 0.56] : [h < 0.2 ? 0.14 + 0.26 * s : 0.07 + 0.2 * s, 0.02 + 0.5 * l]
    : kind === "skin" ? (h > 0.2 && h < 0.6 ? [s * 0.27, l * 0.72] : [0.3 + 0.1 * s, 0.07 + 0.75 * l])
    : kind === "eye" ? [0.2 + s * 0.62, l * 0.84]
    : [0.12 + 0.24 * s, l > 0.85 ? l * 0.72 : 0.05 + 0.44 * l];
  // Violet and magenta were never this strong before chemistry.
  const rare = kind !== "eye" && h > 0.66 && h < 0.92 ? (kind === "wool" ? 0.82 : 0.62) : 1;
  return c.setHSL(h, clamp(S * rare), clamp(L), SRGBColorSpace);
}
/** Old metal and natural stuff used all over the wardrobe. */
export const STUFF = { brass: "#a87b3c", gold: "#b98a42", iron: "#3a3c40", linen: "#a99c82", parchment: "#b8a884", horn: "#7d6446", oxblood: "#4e2622", tan: "#6a4730", saddle: "#4b3122", pitch: "#17130f", ink: "#1c2230" } as const;

/** Somebody dressed for work. Residents only: players choose from lib/look.ts. */
export type Folk = { trade?: "keeper" | "printer" };
/** Complexions as bare skin reflects them, in the order of SKINS. The last is fey: living skin with moss in it. */
const TONES = ["#c19a81", "#b18668", "#9c7052", "#7b5942", "#5a3f31", "#949a7e"] as const;
export const skinOf = (look: Look) => new Color(TONES[look.skin] ?? SKINS[look.skin]);
/** Blood close to the surface. */
export const flushOf = (look: Look, skin = skinOf(look)) => mix(skin, look.skin === 5 ? "#9a5444" : look.skin > 2 ? "#6a2c1c" : "#ab4433", [0.33, 0.34, 0.32, 0.31, 0.29, 0.4][look.skin]);

/** What grows from each choice in HAIR_COLORS: root, length and worn tip. The bright ones are dyed, and the roots have grown out. */
export const SHADES: readonly (readonly [string, string, string])[] = [
  ["#131215", "#252328", "#454349"], ["#1f1713", "#40332b", "#6c5c4f"], ["#38231a", "#764f38", "#a2805f"], ["#463b2d", "#8b7a5c", "#c4b595"],
  ["#4f4d4d", "#96938f", "#cbc8c3"], ["#2b1c1e", "#7a4250", "#b57f88"], ["#16211f", "#2c5551", "#588e88"], ["#1b1724", "#483d63", "#7e72a0"],
];
/** The colour of most of somebody's hair. */
export const hairOf = (look: Look) => new Color(SHADES[look.hairColor][1]);
