import { readFile } from "node:fs/promises";
import { join } from "node:path";

type Font = { name: string; data: Buffer; weight: 500 | 600 | 700; style: "normal" };
let loaded: Promise<Font[]> | null = null;
const load = async (file: string, name: string, weight: Font["weight"]): Promise<Font> =>
  ({ name, weight, style: "normal", data: await readFile(join(process.cwd(), "assets/fonts", file)) });
/** The site's two faces as TrueType, which is what ImageResponse reads, loaded once. */
export function cardFonts(): Promise<Font[]> {
  loaded ??= Promise.all([
    load("LibreCaslonCondensed-Medium.ttf", "Caslon", 500), load("YsabeauOffice-SemiBold.ttf", "Ysabeau", 600), load("YsabeauOffice-Bold.ttf", "Ysabeau", 700),
  ]).catch((e: unknown) => { loaded = null; throw e; });
  return loaded;
}

/** How far each letter of the Caslon moves the pen, in hundredths of its size. */
const WIDE: [number, string][] = [[17, "'"], [20, "’"], [21, ", "], [24, "j"], [25, "l"], [26, "i"], [30, "Jft"], [31, "I"], [34, "1"], [36, "rs-"], [40, "7"], [43, "cz"], [44, "ag35"], [45, "v"], [46, "ey2"], [47, "469"], [48, "kx8"], [49, "S"], [50, "bdoq"], [51, "pu0"], [52, "hn"], [53, "FL"], [54, "P"], [55, "Z"], [56, "E"], [57, "BY"], [59, "V"], [60, "ART"], [63, "CKU"], [64, "X"], [66, "DG"], [67, "NOQ"], [69, "w"], [70, "H"], [76, "m"], [82, "M"], [90, "W"]];
const pen = new Map(WIDE.flatMap(([w, letters]) => [...letters].map((c) => [c, w / 100] as const)));
/** The largest size, up to `most`, at which every line fits the room. */
export const fitting = (lines: string[], most: number, room: number) => Math.min(most, ...lines.map((l) => room / [...l].reduce((sum, c) => sum + (pen.get(c) ?? 0.7), 0)));
