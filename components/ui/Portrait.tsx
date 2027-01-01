"use client";
/** A photographic likeness of a wizard, laid together from the strips scripts/bake-wizards.mjs takes of the real 3D models. Used on buttons, in the builder and wherever there is no 3D. */
import { useEffect, useRef, useState } from "react";
import type { Look, Outfit } from "@/lib/look";

const BARE: Outfit = {};
const ROBES = ["robe-plum", "robe-tidesilk", "robe-aurum"], HATS = ["hat-crumple", "hat-lantern", "hat-comet"], SCARVES = ["scarf-candy", "scarf-aurora"];
/** For each build: how high the middle of the head stands in metres, and its size against a round wizard's. The script prints these. */
const BUILDS = [[1.423, 1], [1.6, 0.935], [1.005, 0.87], [1.493, 0.953]] as const;
/** One cell of a strip. The box is in shares of the picture's width and height. */
type Layer = { strip: string; at: number; of: number; box: [left: number, top: number, width: number, height: number] };

/** Head and shoulders in a box `size` shares wide. A round wizard's head cell is 0.64 m square. */
function head(look: Look, { hat, scarf }: { hat: number; scarf: number }, robe: number | null, [x, y, w, h]: Layer["box"]): Layer[] {
  const box: Layer["box"] = [x, y, w, h], out: Layer[] = [];
  if (robe !== null) out.push({ strip: "robe", at: robe, of: 9, box });
  out.push({ strip: `face-${look.skin}${look.hairColor}`, at: look.face, of: 6, box });
  if (robe !== null && scarf >= 0) out.push({ strip: "scarf", at: scarf, of: 2, box });
  out.push({ strip: `${hat < 0 ? "hair" : "tucked"}-${look.hairColor}`, at: look.hair, of: 7, box });
  if (hat >= 0) out.push({ strip: "hat", at: hat, of: 3, box: [x, y - (h * 2) / 3, w, (h * 5) / 3] });
  return out;
}
function layersOf(look: Look, o: Outfit, whole: boolean): Layer[] {
  const extra = { hat: HATS.indexOf(o.hat ?? ""), scarf: SCARVES.indexOf(o.scarf ?? "") }, own = ROBES.indexOf(o.robe ?? ""), robe = own < 0 ? look.robe : own + 6;
  // A hat needs room above, so the wizard steps back a little.
  if (!whole) return head(look, extra, robe, extra.hat < 0 ? [0, 0, 1, 1] : [0.17, 0.34, 0.66, 0.66]);
  const [up, big] = BUILDS[look.body], side = 0.64 * big, full: Layer["box"] = [0, 0, 1, 1];
  return [
    { strip: `figure-${robe}`, at: look.body, of: 4, box: full }, { strip: "hands", at: look.skin * 4 + look.body, of: 24, box: full },
    ...(extra.scarf < 0 ? [] : [{ strip: "scarves", at: extra.scarf * 4 + look.body, of: 8, box: full }]),
    // The figure's cell is 1.2 m by 2 m, and ends 5 cm under the ground.
    ...head(look, extra, null, [0.5 - side / 2.4, (1.95 - up - 0.018 * big - side / 2) / 2, side / 1.2, side / 2]),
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

/** `size` is the height in pixels; leave it out to fill the parent. A whole wizard is three fifths as wide as tall, and a hat stands out over the top. */
export function Portrait({ look, outfit = BARE, size, className = "", whole = false }: { look: Look; outfit?: Outfit; size?: number; className?: string; /** head to boots instead of head and shoulders */ whole?: boolean }) {
  const next = layersOf(look, outfit, whole), key = next.map((l) => l.strip).join(), [ready, setReady] = useState(""), held = useRef<Layer[]>([]);
  // Keep the last picture until every new strip is here, or a change of hair colour would show a bald head for a moment.
  const now = ready === key || next.every((l) => seen.get(l.strip) === true) ? next : null;
  useEffect(() => { if (now) held.current = now; });
  useEffect(() => { let gone = false; void Promise.all(key.split(",").map(fetchStrip)).then(() => { if (!gone) setReady(key); }); return () => { gone = true; }; }, [key]);
  return (
    <span className={`likeness ${className}`} data-whole={whole} style={size ? { width: whole ? size * 0.6 : size, height: size } : undefined} aria-hidden="true">
      {(now ?? held.current).map((l) => <i key={l.strip} style={{ left: `${l.box[0] * 100}%`, top: `${l.box[1] * 100}%`, width: `${l.box[2] * 100}%`, height: `${l.box[3] * 100}%`, backgroundImage: `url(/figures/${l.strip}.webp)`, backgroundSize: `${l.of * 100}% 100%`, backgroundPosition: `${(l.at / (l.of - 1)) * 100}% 0` }} />)}
    </span>
  );
}
