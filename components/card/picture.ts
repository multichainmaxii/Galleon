/** Server side. Lays a wizard together under the lane's lantern, from the pieces scripts/bake-card.mjs photographs of the real 3D models. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { GUILD_COLORS, ITEMS, type Slot } from "@/lib/items";
import type { Look, Outfit } from "@/lib/look";

export const PICTURE = { width: 1200, height: 675 };
type Box = [left: number, top: number, width: number, height: number];
type Store = { lane: Buffer; bin: Buffer; /** Where each piece lies in the file, and its box in pixels from the middle of the head. */ layers: Record<string, [at: number, length: number, ...box: Box]>; /** By build: the size of the head against a round wizard's, and how far the ground is below its middle. */ crowns: Record<string, [number, number]>; /** By build: the hand a pet rides on. */ perch: Record<string, [number, number]> };
/** How many of each there are to draw, in the order of the catalogue. The script uses the same order. */
const kin = (slot: Slot) => ITEMS.filter((i) => i.slot === slot).map((i) => i.id);
const ROBES = kin("robe"), HATS = kin("hat"), SCARVES = kin("scarf"), GUILDS = Object.keys(GUILD_COLORS), WANDS = kin("wand"), PETS = kin("pet");
/** Where a pet that does not ride on the hand sits: on the gatepost, or about the lantern. */
const SEATS: Record<string, [number, number]> = { "pet-cat": [1076, 520], "pet-toad": [1076, 500], "pet-dragon": [1076, 520], "pet-moonmoth": [1040, 250] };
/** The middle of the head, for each build. Small ones stand lower. */
const X = 826, REACH = 1106, EYES = [268, 258, 340, 264], HATTED = 26;

/** The wizard is printed a little lighter than the lane. Dark skin takes more light and pale skin less, so no face is lost or burned out at the size of a post. */
const LIFT = [1.17, 1.16, 1.15], SKIN = [0.98, 1.06, 1.16, 1.36, 1.52, 1.1];
/** Two small lights of the lane sit right where a name ends and read as stray marks beside it, so they are turned down. */
const DIM = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675"><filter id="s" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter><rect x="523" y="364" width="27" height="28" rx="3" fill="#4e312c" filter="url(#s)"/><svg width="232" height="675"><ellipse cx="208" cy="402" rx="42" ry="22" fill="#2b343c" opacity=".92" filter="url(#s)"/></svg></svg>`);

let store: Promise<Store> | null = null;
const open = () => (store ??= (async () => {
  const dir = join(process.cwd(), "assets/card"), [lane, bin, list] = await Promise.all([readFile(join(dir, "lane.webp")), readFile(join(dir, "layers.bin")), readFile(join(dir, "layers.json"), "utf8")]);
  return { lane, bin, ...(JSON.parse(list) as Omit<Store, "lane" | "bin">) };
})().catch((e: unknown) => { store = null; throw e; }));

/** Names of the pieces, back to front, and whether each belongs to the head and so grows with it. */
export function piecesOf(look: Look, o: Outfit): { name: string; head?: boolean }[] {
  const n = (all: string[], id?: string) => (id ? all.indexOf(id) : -1), robe = n(ROBES, o.robe), wand = n(WANDS, o.wand), pet = n(PETS, o.pet), sash = n(GUILDS, o.guild), scarf = n(SCARVES, o.scarf), hat = n(HATS, o.hat), b = look.body;
  const pose = (wand < 0 ? 0 : 1) + (o.pet === "pet-owl" || o.pet === "pet-clinkling" ? 2 : 0), some = (at: number, name: string, head?: boolean) => (at < 0 ? [] : [{ name, head }]);
  return [
    { name: `body/${robe < 0 ? look.robe : robe + 6}.${b}.${pose}` }, { name: `hand/${look.skin}.${b}.${pose}` }, ...some(sash, `sash/${sash}.${b}.${pose}`),
    { name: `face/${look.skin}.${look.hairColor}.${look.face}`, head: true }, ...some(scarf, `scarf/${scarf}.${b}.${pose}`), { name: `${hat < 0 ? "hair" : "tuck"}/${look.hairColor}.${look.hair}`, head: true },
    ...some(hat, `hat/${hat}`, true), ...some(wand, `wand/${wand}.${b}`), ...some(pet, `pet/${pet}`),
  ];
}

/** The finished picture as a data address, ready for ImageResponse. */
export async function picture(look: Look, outfit: Outfit): Promise<string> {
  const s = await open(), [size] = s.crowns[look.body], y0 = EYES[look.body] + (outfit.hat ? HATTED : 0), rides = outfit.pet === "pet-owl" || outfit.pet === "pet-clinkling", x0 = rides ? Math.min(X, REACH - s.perch[look.body][0]) : X, { width: W, height: H } = PICTURE;
  const pieces = piecesOf(look, outfit).filter((p) => s.layers[p.name]);
  const laid = await Promise.all(pieces.map(async ({ name, head }): Promise<OverlayOptions | null> => {
    const [at, length, l, t, w, h] = s.layers[name], k = head ? size : 1, seat = name.startsWith("pet/") ? SEATS[outfit.pet ?? ""] ?? [x0 + s.perch[look.body][0], y0 + s.perch[look.body][1]] : [x0, y0];
    const lift = /^(face|hand)/.test(name) ? LIFT.map((v) => v / LIFT[0] * SKIN[look.skin]) : LIFT, left = Math.round(seat[0] + l * k), top = Math.round(seat[1] + t * k), wide = Math.max(1, Math.round(w * k)), tall = Math.max(1, Math.round(h * k));
    // What hangs over the edge of the picture is cut off.
    const x = Math.max(0, -left), y = Math.max(0, -top), cw = Math.min(wide - x, W - left - x), ch = Math.min(tall - y, H - top - y);
    if (cw <= 0 || ch <= 0) return null;
    let img = sharp(s.bin.subarray(at, at + length)); if (k !== 1) img = img.resize(wide, tall, { fit: "fill" });
    const { data, info } = await img.extract({ left: x, top: y, width: cw, height: ch }).ensureAlpha().linear([...lift, 1], [3, 3, 3, 0]).raw().toBuffer({ resolveWithObject: true });
    return { input: data, raw: { width: info.width, height: info.height, channels: 4 }, left: left + x, top: top + y };
  }));
  const { data, info } = await sharp(s.lane).composite([{ input: DIM }, ...laid.filter((l) => l !== null)]).removeAlpha().raw().toBuffer({ resolveWithObject: true }), raw = { width: W, height: H, channels: info.channels };
  // Flames, wands and gold thread bleed a little into the night, as they do on film. It also settles the wizard into the lane.
  const glow = await sharp(data, { raw }).resize(W / 4).linear(1.9, -250).blur(7).resize(W, H, { fit: "fill" }).png({ compressionLevel: 1 }).toBuffer();
  const png = await sharp(data, { raw }).composite([{ input: glow, blend: "screen" }]).png({ compressionLevel: 1 }).toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}
