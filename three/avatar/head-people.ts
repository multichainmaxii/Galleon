/** Who everybody is, in millimetres. Shared by the clay (head-sculpt.ts) and the site (head.ts). */
export type V3 = [number, number, number];
/** One person. Every number is a departure from, or a multiple of, an average adult. */
export type Person = {
  /** Skull breadth, cheekbone breadth and jaw breadth, added to each side. */ skull: number; cheek: number; jaw: number;
  /** Chin: half width, forward, and drop. */ chin: V3; /** Ridge over the eyes, and how far the forehead leans back. */ ridge: number; slope: number;
  /** Nose: bridge forward, tip forward, tip up, wing half width, bulk of the tip, bump on the bridge, bridge breadth. */ nose: { root: number; tip: number; up: number; wing: number; ball: number; hump: number; bridge: number };
  /** Eyes: spread, width, upper and lower opening, slant, weight of the fold over the lid, depth in the skull. */ eye: { gap: number; wide: number; up: number; low: number; slant: number; hood: number; deep: number };
  /** Lips: upper and lower fullness, half width, forward, corner lift. */ lip: { up: number; low: number; wide: number; out: number; lift: number };
  /** Length of the face below the eyes. */ long: number; /** Fat of the cheek, hollow under the cheekbone, fat under the jaw. */ fat: number; hollow: number; jowl: number;
  /** 0 to 1: how far time has gone on. */ age: number; /** Cheeks pushed up by a smile. */ smile: number; neck: number; /** Voice box. */ apple?: number; brow: number; ear: number;
};
const MEAN: Person = {
  skull: 0, cheek: 0, jaw: 0, chin: [0, 0, 0], ridge: 0, slope: 0, nose: { root: 0, tip: 0, up: 0, wing: 0, ball: 0, hump: 0, bridge: 0 }, eye: { gap: 0, wide: 0, up: 0, low: 0, slant: 0, hood: 0, deep: 0 },
  lip: { up: 1, low: 1, wide: 0, out: 0, lift: 0 }, long: 1, fat: 0, hollow: 0, jowl: 0, age: 0.2, smile: 0, neck: 0, brow: 0, ear: 1,
};
type Part = Partial<Omit<Person, "nose" | "eye" | "lip">> & { nose?: Partial<Person["nose"]>; eye?: Partial<Person["eye"]>; lip?: Partial<Person["lip"]> };
const who = (o: Part): Person => ({ ...MEAN, ...o, nose: { ...MEAN.nose, ...o.nose }, eye: { ...MEAN.eye, ...o.eye }, lip: { ...MEAN.lip, ...o.lip } });
/** In the order of FACES in lib/look.ts. */
export const PEOPLE: Person[] = [
  // A woman near fifty, broad soft cheeks, smiling with all of her face.
  who({ skull: -1, cheek: 2, jaw: -5, chin: [-2, 0, -1], ridge: -4, slope: -4, nose: { root: -2.5, tip: -2, up: 1.5, wing: 0.8, ball: 0.6 }, eye: { up: -0.7, low: -1.5, wide: -1, slant: 0 }, lip: { up: 1, low: 1.05, wide: 1.5, lift: 2.6, out: -1 }, long: 0.96, fat: 5, age: 0.45, smile: 5, jowl: 2, neck: -3, brow: 2, ear: 0.96 }),
  // A lean man of thirty-five with a long bent nose and a long jaw.
  who({ skull: -2, cheek: 1.5, jaw: 0, chin: [1, 3, 2], ridge: 2.5, nose: { root: 2, tip: 1, up: -1.4, wing: -0.3, hump: 1.2, bridge: 0.4, ball: -0.2 }, eye: { up: -0.8, low: -1, slant: 3, hood: 1.6, deep: 1 }, lip: { up: 0.7, low: 0.75, wide: 2, lift: 1, out: -1.5 }, long: 1.07, fat: 0, hollow: 1.2, age: 0.35, apple: 4, brow: -1.5, ear: 1.02 }),
  // A woman in her twenties: small chin, short nose, full mouth.
  who({ skull: -2, cheek: 0.5, jaw: -8, chin: [-3, 0.5, -1], ridge: -5, slope: -6, nose: { root: -2, tip: -3.5, up: 2.2, wing: -1.8, ball: -0.9, bridge: -0.8 }, eye: { wide: 2.5, up: -2.1, low: 0, slant: 1.5, hood: -1, gap: 0.5 }, lip: { up: 1.22, low: 1.15, wide: -1, out: -0.5 }, long: 0.95, fat: 4.5, age: 0, neck: -8, brow: 3, ear: 0.9 }),
  // A broad young man with a wide nose.
  who({ skull: 1, cheek: 2.5, jaw: 4, chin: [4, 1, 0], ridge: 1, nose: { root: -3, tip: -1, up: 1, wing: 3.6, ball: 2, bridge: 1.8 }, eye: { up: 1.3, low: 0.2, wide: 1, hood: 0, gap: 1.2 }, lip: { up: 1.22, low: 1.15, wide: 0 }, fat: 2, age: 0.12, apple: 2.5, neck: 4, brow: 5, ear: 1.05 }),
  // A heavy-browed man past sixty.
  who({ skull: 2, cheek: 1, jaw: 5, chin: [2, 0, 0], ridge: 5, slope: 5, nose: { root: 1, tip: 2.2, up: -1, wing: 2.6, ball: 1.8, hump: 1.5, bridge: 1.6 }, eye: { up: -0.5, low: -0.1, hood: 2.6, deep: 2, slant: -3 }, lip: { up: 0.6, low: 0.85, out: -1 }, long: 1.03, hollow: 1, jowl: 5, age: 0.85, apple: 2, neck: 4, brow: -2, ear: 1.14 }),
  // A fine-boned woman of nearly seventy.
  who({ skull: -3, cheek: 1, jaw: -6, chin: [-4, 2, 1], ridge: -2.5, slope: -1, nose: { root: 1, tip: 1.5, up: -0.8, wing: -1.8, ball: -1.7, bridge: -1.4, hump: 1.2 }, eye: { up: -0.3, low: 0.1, hood: 2, slant: -2, deep: 1.5 }, lip: { up: 0.5, low: 0.65, wide: -1, out: -2 }, long: 1.03, fat: -1.5, hollow: 2, jowl: 2, age: 0.95, neck: -8, brow: 0.5, ear: 1.06 }),
];

/** Lets the lower face out or takes it in, once everything is in place. */
export const stretch = (p: Person, y: number) => (y > -11 ? y : y + (p.long - 1) * (y > -19 ? -((y + 11) ** 2) / 16 : y + 15));
export const EYE_R = 13;
/** Middle of the eyeball. */
export const eyeAt = (p: Person): V3 => [31.5 + p.eye.gap, 0, 69.5 - p.eye.deep];
