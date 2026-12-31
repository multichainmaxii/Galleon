import { readFile } from "node:fs/promises";
import { join } from "node:path";

type Font = { name: string; data: Buffer; weight: 700 | 900; style: "normal" };
let loaded: Promise<Font[]> | null = null;
const load = async (file: string, name: string, weight: Font["weight"]): Promise<Font> =>
  ({ name, weight, style: "normal", data: await readFile(join(process.cwd(), "assets/fonts", file)) });
/** The reading face as TrueType, read once. Titles are cut in capitals.ts and need no font. */
export function cardFonts(): Promise<Font[]> {
  loaded ??= Promise.all([
    load("Nunito-Bold.ttf", "Nunito", 700), load("Nunito-Black.ttf", "Nunito", 900),
  ]).catch((e: unknown) => { loaded = null; throw e; });
  return loaded;
}
