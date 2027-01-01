"use client";
/** A photographic likeness of a wizard, laid together from the strips scripts/bake-wizards.mjs takes of the real 3D models. Used on buttons, in the builder and wherever there is no 3D. */
import { useEffect, useRef, useState } from "react";
import type { Look, Outfit } from "@/lib/look";

const BARE: Outfit = {};
const ROBES = ["robe-plum", "robe-tidesilk", "robe-aurum"], HATS = ["hat-crumple", "hat-lantern", "hat-comet"], SCARVES = ["scarf-candy", "scarf-aurora"];
/** For each build: how high the middle of the head stands in metres, and its breadth and height against a round wizard's. The script prints these. */
const BUILDS = [[1.569, 1, 1], [1.732, 0.981, 1.062], [1.477, 0.893, 0.942], [1.663, 1.051, 1.051]] as const;
/** In metres, as in the script: a head's cell and how far its middle is under the middle of the head; a figure's cell, which ends 5 cm under the ground. */
const BUST = 0.37, LOW = 0.027, TALL = 2.05, WIDE = TALL / 2;
/** In the order of HATS: a hat needs room above, so the wizard steps back just as far as it is tall. */
const ROOM = [0.74, 0.79, 0.87];
/** Long hair, in the order of HAIRS, and the cell after the last that shows how somebody with a beard ties it. */
const LONG = 5, TIED = 7, BEARDED = 4;
/** One cell of a strip. The box is in shares of the picture's width and height. */
type Layer = { strip: string; at: number; of: number; box: [left: number, top: number, width: number, height: number] };

/** Head and shoulders in a box. */
function head(look: Look, { hat, scarf }: { hat: number; scarf: number }, robe: number | null, [x, y, w, h]: Layer["box"]): Layer[] {
  const box: Layer["box"] = [x, y, w, h], out: Layer[] = [], style = look.hair === LONG && look.face === BEARDED ? TIED : look.hair;
  if (robe !== null) out.push({ strip: "robe", at: robe, of: 9, box });
  if (robe !== null) out.push({ strip: "neck", at: look.skin, of: 6, box });
  out.push({ strip: `face-${look.skin}${look.hairColor}`, at: look.face, of: 6, box });
  if (robe !== null && scarf >= 0) out.push({ strip: "scarf", at: scarf, of: 2, box });
  out.push({ strip: `${hat < 0 ? "hair" : "tucked"}-${look.hairColor}`, at: style, of: 8, box });
  if (hat >= 0) out.push({ strip: `hat-${hat}`, at: style, of: 8, box: [x, y - (h * 2) / 3, w, (h * 5) / 3] });
  return out;
}
function layersOf(look: Look, o: Outfit, whole: boolean): Layer[] {
  const extra = { hat: HATS.indexOf(o.hat ?? ""), scarf: SCARVES.indexOf(o.scarf ?? "") }, own = ROBES.indexOf(o.robe ?? ""), robe = own < 0 ? look.robe : own + 6;
  const near = ROOM[extra.hat] ?? 1; if (!whole) return head(look, extra, robe, [(1 - near) / 2, 1 - near, near, near]);
  const [up, broad, high] = BUILDS[look.body], w = BUST * broad, h = BUST * high, full: Layer["box"] = [0, 0, 1, 1];
  return [
    { strip: `figure-${robe}`, at: look.body, of: 4, box: full }, { strip: "hands", at: look.skin * 4 + look.body, of: 24, box: full },
    ...(extra.scarf < 0 ? [] : [{ strip: "scarves", at: extra.scarf * 4 + look.body, of: 8, box: full }]),
    ...head(look, extra, null, [0.5 - w / 2 / WIDE, (TALL - 0.05 - up + LOW * high - h / 2) / TALL, w / WIDE, h / TALL]),
  ];
}

const seen = new Map<string, Promise<void> | true>();
const fetchStrip = (strip: string) => {
  const had = seen.get(strip);
  if (had) return had;
  const img = new Image(); img.src = `/figures/${strip}.webp`;
  // A strip that will not load must not hold back the others.
  const got = img.decode().catch(() => {}).then(() => { seen.set(strip, true); });
  seen.set(strip, got);
  return got;
};

/** `size` is the height in pixels; leave it out to fill the parent. A whole wizard is half as wide as tall, and a hat stands out over the top. */
export function Portrait({ look, outfit = BARE, size, className = "", whole = false }: { look: Look; outfit?: Outfit; size?: number; className?: string; /** head to boots instead of head and shoulders */ whole?: boolean }) {
  const next = layersOf(look, outfit, whole), key = next.map((l) => l.strip).join(), [ready, setReady] = useState(""), held = useRef<Layer[]>([]);
  // Keep the last picture until every new strip is here, or a change of hair colour would show a bald head for a moment.
  const now = ready === key || next.every((l) => seen.get(l.strip) === true) ? next : null;
  useEffect(() => { if (now) held.current = now; });
  useEffect(() => { let gone = false; void Promise.all(key.split(",").map(fetchStrip)).then(() => { if (!gone) setReady(key); }); return () => { gone = true; }; }, [key]);
  return (
    <span className={`likeness ${className}`} data-whole={whole} style={size ? { width: whole ? size / 2 : size, height: size } : undefined} aria-hidden="true">
      {(now ?? held.current).map((l) => <i key={l.strip} style={{ left: `${l.box[0] * 100}%`, top: `${l.box[1] * 100}%`, width: `${l.box[2] * 100}%`, height: `${l.box[3] * 100}%`, backgroundImage: `url(/figures/${l.strip}.webp)`, backgroundSize: `${l.of * 100}% 100%`, backgroundPosition: `${(l.at / (l.of - 1)) * 100}% 0` }} />)}
    </span>
  );
}
