/**
 * Where everything stands. The alley runs from s = 0 (the gate) to s = LENGTH (the Ember Vault)
 * and wanders left and right. Units are metres; a wizard is about 1.7 tall. No three.js here,
 * so the page can import it without loading the 3D code.
 */
export type PlaceId = "wands" | "pets" | "robes" | "owls" | "news" | "vault";
export type Place = { id: PlaceId; name: string; tag: string; sells: string; s: number; side: -1 | 0 | 1; accent: string };

export const LENGTH = 92;
/** Paved width. Shop doorsteps stand at the edge. */
export const WIDTH = 9;
export const PLACES: readonly Place[] = [
  { id: "wands", name: "Thistle & Spark", tag: "Wands, turned and tested by hand", sells: "Wands", s: 14, side: -1, accent: "#a87b3c" },
  { id: "pets", name: "The Purring Cauldron", tag: "Companions of distinction", sells: "Pets", s: 27, side: 1, accent: "#8a5236" },
  { id: "robes", name: "Moonthread & Hem", tag: "Robes, hats and guild colours", sells: "Clothes", s: 41, side: -1, accent: "#8a8271" },
  { id: "owls", name: "Hoot & Quill", tag: "Letters, day and night", sells: "Messages", s: 55, side: 1, accent: "#b08d4c" },
  { id: "news", name: "The Evening Cinder", tag: "The evening edition", sells: "News", s: 69, side: -1, accent: "#7a5a48" },
  { id: "vault", name: "The Ember Vault", tag: "Where $GALLEON goes up in green", sells: "Chart & burns", s: 90, side: 0, accent: "#3fae74" },
];
export const PLACE_BY_ID = Object.fromEntries(PLACES.map((p) => [p.id, p])) as Record<PlaceId, Place>;

/** Centre of the street at s, and the direction it runs. Travel is towards -z. */
export function streetAt(s: number): { x: number; z: number; tx: number; tz: number } {
  const x = 3.2 * Math.sin(s * 0.075) + 1.1 * Math.sin(s * 0.17 + 1);
  const dx = 3.2 * 0.075 * Math.cos(s * 0.075) + 1.1 * 0.17 * Math.cos(s * 0.17 + 1);
  const n = Math.hypot(dx, 1);
  return { x, z: -s, tx: dx / n, tz: -1 / n };
}
/** A point `off` metres right (+) or left (-) of the centre line, walking up the alley. */
export function beside(s: number, off: number) {
  const p = streetAt(s);
  return { x: p.x - p.tz * off, z: p.z + p.tx * off };
}
/** Doorstep position and the yaw that turns a model's +Z front to face the street. */
export function doorstep(place: Place): { x: number; z: number; yaw: number } {
  const p = streetAt(place.s);
  if (place.side === 0) return { x: p.x, z: p.z, yaw: Math.atan2(-p.tx, -p.tz) };
  const at = beside(place.s, place.side * (WIDTH / 2 + 0.3));
  return { x: at.x, z: at.z, yaw: Math.atan2(p.x - at.x, p.z - at.z) };
}
