/**
 * The lane at dusk, drawn in true perspective: metres in, SVG out. Timber and stone fronts with
 * jetties, leaded windows, hanging signs, iron lanterns and wet cobbles. Used by the first
 * screen, the cards and the link preview.
 */
import { rng } from "@/lib/look";
import { EMBER, IRON, Ink, LAMP, d, dot, mix, move, patch, wire } from "./ink";

export type LaneOptions = {
  w: number; h: number; /** where the lane runs to, across the picture */ x: number; /** eye level, down the picture */ y: number;
  /** pixels per metre at one metre away */ lens?: number; seed?: string; /** sideways drift of the lane as it goes */ bend?: number; /** half the width of the lane */ half?: number;
  /** nearest building */ near?: number; signs?: boolean;
};
type V = readonly [x: number, y: number, z: number];
const FOG = "#4a4a50", FAR = 46;
const WALLS = ["#6f6a60", "#8f8468", "#5f5850", "#857a66", "#6a5a4c", "#75705f"], ROOF = "#343a42", BEAM = "#2c2019", LIT = ["#ffc56e", "#f0a050", "#ffd793"];

export function lane(k: Ink, o: LaneOptions): string {
  const { w, h } = o, lens = o.lens ?? w * 0.62, half = o.half ?? 3.1, bend = o.bend ?? 0.004, r = rng(o.seed ?? "emberwick"), eye = 1.62;
  const drift = (z: number) => bend * Math.max(0, z - 4) ** 2;
  const at = ([x, y, z]: V): [number, number] => [o.x + ((x + drift(z)) * lens) / z, o.y - ((y - eye) * lens) / z];
  /** Always wound the same way, so pieces of one colour can be joined into one path. */
  const shape = (...v: V[]) => {
    const q = v.map(at), turn = q.reduce((n, [a, b], i) => { const [c, e] = q[(i + 1) % q.length]; return n + a * e - c * b; }, 0);
    return `M${(turn < 0 ? q.reverse() : q).map(([a, b]) => d`${a} ${b}`).join("L")}Z`;
  };
  /** Distance swallows colour. */
  const mist = (c: string, z: number, more = 0) => mix(c, FOG, Math.min(0.9, 1 - Math.exp(-Math.max(0, z - 5) * 0.05) + more));
  const lamps: { x: number; y: number; s: number; z: number; side: number }[] = [];

  const front = (side: number, z0: number, wide: number, floors: number, n: number) => {
    const z1 = z0 + wide, zm = z0 + wide / 2, wall = WALLS[n % WALLS.length], timber = n % 3 !== 0, x0 = side * (half + 0.15 + r() * 0.3), out = side * 7;
    const sag = () => (r() - 0.5) * 0.12, inward = (i: number) => x0 - side * (i > 0 ? 0.28 * i : 0), rise = 2.75 + r() * 0.35, top = floors * rise + 0.3;
    let s = "";
    const quad = (x: number, y0: number, y1: number, a: number, b: number, c: string, op = 1) => patch(shape([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]), c, op);
    const beam = (x: number, ya: number, za: number, yb: number, zb: number, t: number, c = BEAM) => { const up = Math.abs(yb - ya) > Math.abs(zb - za); return patch(up ? shape([x, ya, za - t], [x, ya, za + t], [x, yb, zb + t], [x, yb, zb - t]) : shape([x, ya - t, za], [x, ya + t, za], [x, yb + t, zb], [x, yb - t, zb]), mist(c, (za + zb) / 2)); };
    const window = (x: number, y: number, z: number, ww: number, hh: number, on: boolean, cols: number, rows: number) => {
      const a = z - ww / 2, b = z + ww / 2, glass = shape([x, y, a], [x, y, b], [x, y + hh, b], [x, y + hh, a]), [gx, gy] = at([x, y + hh / 2, z]), size = (hh * lens) / z, warm = LIT[Math.floor(r() * 3)];
      let g = quad(x, y - 0.1, y + hh + 0.12, a - 0.1, b + 0.1, mist(BEAM, z));
      if (on) {
        let room = "";
        // Shelves and what stands on them, or a curtain drawn half across.
        if (rows > 4) for (const q of [0.3, 0.6]) { room += beam(x, y + hh * q, a, y + hh * q, b, 0.025, "#1c0f08"); for (let c = a + 0.06; c < b - 0.12; ) { const cw = 0.07 + r() * 0.13, ch = 0.1 + r() * 0.26; if (r() > 0.2) room += quad(x, y + hh * q, y + hh * q + ch, c, c + cw, ["#2a160b", "#4a2712", "#1b1310"][Math.floor(r() * 3)], 0.86); c += cw + 0.03 + r() * 0.05; } }
        else room += patch(shape([x, y, a], [x, y, a + ww * 0.3], [x, y + hh * 0.5, a + ww * (0.12 + r() * 0.2)], [x, y + hh, a + ww * 0.36], [x, y + hh, a]), "#2a1508", 0.62) + patch(shape([x, y, b - ww * 0.2], [x, y, b], [x, y + hh, b], [x, y + hh, b - ww * 0.3]), "#2a1508", 0.5);
        g += patch(glass, k.room(warm)) + (z > 12 ? patch(glass, FOG, Math.round(Math.min(0.55, (z - 12) * 0.022) * 100) / 100) : "") + room;
      } else g += patch(glass, mist("#1d232b", z)) + patch(shape([x, y + hh * 0.5, a], [x, y + hh * 0.8, b], [x, y + hh, b], [x, y + hh, a]), mist("#4d5966", z), 0.5);
      const t = 0.022; for (let i = 1; i < cols; i++) g += beam(x, y, a + (ww * i) / cols, y + hh, a + (ww * i) / cols, t, "#15100c"); for (let i = 1; i < rows; i++) g += beam(x, y + (hh * i) / rows, a, y + (hh * i) / rows, b, t, "#15100c");
      g += quad(x - side * 0.09, y - 0.17, y - 0.07, a - 0.18, b + 0.18, mist("#6d6350", z));
      return on ? g + k.glow(gx, gy, size * 1.4, "#d07a30", z < 9 ? 0.14 : 0.2) : g;
    };

    /* the end wall that faces us, then each floor leaning out over the one below */
    for (let i = 0; i < floors; i++) {
      const x = inward(i), y0 = i ? i * rise + 0.3 : 0, y1 = (i + 1) * rise + 0.3, tone = i === 0 && timber ? "#625c52" : wall, end = mist(mix(tone, "#12141a", 0.62), z0);
      s += patch(shape([x, y0, z0], [out, y0, z0], [out, y1, z0], [x, y1, z0]), end);
      if (timber && i) for (const q of [0, 1.3, 2.6]) s += patch(shape([x + side * q, y0, z0], [x + side * (q + 0.2), y0, z0], [x + side * (q + 0.2), y1, z0], [x + side * q, y1, z0]), mist("#1a130f", z0));
      const [, ya] = at([x, y1, zm]), [, yb] = at([x, y0, zm]);
      s += patch(shape([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]), k.along([[0, mist(mix(tone, "#171a20", 0.62), zm)], [0.75, mist(mix(tone, "#171a20", 0.42), zm)], [1, mist(mix(tone, "#8a5426", i ? 0.06 : 0.22), zm)]], 0, ya, 0, yb));
      if (i === 0 || !timber) for (let c = 0; c < (z0 < 9 ? 26 : z0 < 18 ? 12 : 5); c++) { const cy = y0 + Math.floor(r() * 9) * 0.3, cz = z0 + r() * (wide - 0.8), cw = 0.35 + r() * 0.4; s += quad(x, cy + 0.02, cy + 0.28, cz, Math.min(z1, cz + cw), mist(r() > 0.5 ? "#8b806a" : "#26231f", cz), 0.32); }
      if (timber && i) {
        const posts = Math.max(3, Math.round(wide / 1.15));
        for (let p = 0; p <= posts; p++) { const z = z0 + 0.1 + ((wide - 0.2) * p) / posts; s += beam(x, y0, z, y1, z + sag(), 0.085); }
        s += beam(x, y0 + 0.12, z0, y0 + 0.12 + sag(), z1, 0.13) + beam(x, y1 - 0.1, z0, y1 - 0.1 + sag(), z1, 0.11) + beam(x, y0 + rise * 0.36, z0, y0 + rise * 0.36, z1, 0.06);
        for (const p of [0, posts - 1]) { const a = z0 + (wide * p) / posts + 0.12, b = a + wide / posts - 0.24; s += p ? beam(x, y1 - 0.2, a, y0 + 0.2, b, 0.07) : beam(x, y0 + 0.2, a, y1 - 0.2, b, 0.07); }
      }
      if (i) { // shadow and brackets under the jetty
        const b = inward(i - 1); s += patch(shape([b, y0, z0], [b, y0, z1], [b, y0 - 0.7, z1], [b, y0 - 0.7, z0]), "#07080b", 0.42);
        for (let p = 0; p < 5; p++) { const z = z0 + 0.3 + ((wide - 0.6) * p) / 4; s += patch(shape([b, y0 - 0.34, z], [b, y0, z], [x, y0, z], [x, y0 - 0.07, z], [b - side * 0.1, y0 - 0.16, z]), mist("#3a2a1f", z)); }
      }
      if (i) { const count = wide > 4.6 ? 2 : 1; for (let q = 0; q < count; q++) s += window(x - side * 0.03, y0 + 0.95, z0 + (wide * (q + 0.5)) / count + sag() * 2, 1.25 + r() * 0.3, 1.25, r() < 0.62, 4, 4); }
      else {
        const door = r() > 0.5, a = door ? z0 + 0.45 : z0 + wide - 1.45, c = door ? z0 + wide * 0.62 : z0 + wide * 0.36, sw = wide * 0.5, colour = ["#2c211a", "#262b28", "#331f1b", "#24282d"][n % 4];
        s += quad(x - side * 0.05, 0, 2.62, z0 + 0.15, z1 - 0.15, mist(colour, zm), 0.95);
        s += quad(x - side * 0.07, 0, 2.2, a, a + 1, mist("#120d0a", a)) + quad(x - side * 0.08, 0.1, 2.05, a + 0.08, a + 0.92, mist(mix(colour, "#6a4a30", 0.35), a)) + quad(x - side * 0.09, 1.25, 1.95, a + 0.2, a + 0.8, mist("#c47a34", a)) + beam(x - side * 0.1, 1.25, a + 0.5, 1.95, a + 0.5, 0.025);
        s += window(x - side * 0.34, 0.75, c, sw, 1.5, true, Math.round(sw / 0.36), 5) + quad(x - side * 0.3, 0.1, 0.62, c - sw / 2 - 0.1, c + sw / 2 + 0.1, mist(mix(colour, "#0b0a0a", 0.25), c));
        s += quad(x - side * 0.4, 2.42, 2.86, z0 + 0.1, z1 - 0.1, mist("#1b1613", zm)) + beam(x - side * 0.42, 2.88, z0, 2.88, z1, 0.05, "#7a6038") + beam(x - side * 0.42, 2.4, z0, 2.4, z1, 0.03, "#7a6038") + beam(x - side * 0.42, 2.64, z0 + wide * 0.24, 2.64, z1 - wide * 0.24, 0.055, "#b98d4a");
      }
    }
    /* roof: a gable to the lane, a slope of slates towards us, a stack */
    const x = inward(floors - 1), peak = top + 1.9 + r() * 1.5, e = x - side * 0.3;
    s += patch(shape([e, top - 0.1, z0 - 0.25], [e, peak, zm], [out, peak, zm], [out, top - 0.1, z0 - 0.25]), mist(mix(ROOF, "#0e1016", 0.35), z0));
    for (let c = 1; c < 9; c++) { const t = c / 9; s += wire(`M${at([e, top + (peak - top) * t, z0 + (zm - z0) * t]).map((v) => v.toFixed(1)).join(" ")}L${at([out, top + (peak - top) * t, z0 + (zm - z0) * t]).map((v) => v.toFixed(1)).join(" ")}`, mist("#59616b", z0), Math.min(2, 12 / z0), 0.35); }
    s += patch(shape([x, top, z0], [x, peak - 0.1, zm], [x, top, z1]), mist(mix(wall, "#171a20", 0.55), zm)) + window(x - side * 0.03, top + 0.35, zm, 0.8, 0.85, r() < 0.5, 2, 3);
    s += beam(x, top, zm, peak, zm, 0.05) + beam(e, top - 0.12, z0 - 0.25, peak, zm, 0.14, "#1c1512") + beam(e, peak, zm, top - 0.12, z1 + 0.25, 0.14, "#1c1512");
    const cz = zm + 0.5, cx = x + side * 1.3; s += patch(shape([cx, peak - 1, cz], [cx + side * 0.9, peak - 1, cz], [cx + side * 0.86, peak + 1.7, cz], [cx + side * 0.04, peak + 1.7, cz]), mist("#3f3430", cz)) + patch(shape([cx - side * 0.1, peak + 1.6, cz], [cx + side, peak + 1.6, cz], [cx + side, peak + 1.8, cz], [cx - side * 0.1, peak + 1.8, cz]), mist("#221d1c", cz));
    /* a sign on an iron arm, and a lantern */
    const flat = (px: number, py: number, pz: number, body: string) => { const [sx, sy] = at([px, py, pz]); return move(sx, sy, body, lens / pz / 100); };
    if (o.signs !== false && z0 > 4.4) s += flat(x0 - side * 0.5, 3.5, z0 + 0.4, wire("M-58 0H58M-40 0V20M40 0V20", mist("#121213", z0), 6) + `<path d="${n % 2 ? "M-52 20H52V104H-52Z" : "M0 18C44 18 56 40 56 62S44 108 0 108S-56 86 -56 62S-44 18 0 18Z"}" fill="${mist("#221a15", z0)}" stroke="${mist("#8a6a38", z0)}" stroke-width="5"/>` + EMBLEM(n).replaceAll("#g", mist("#bf934e", z0)));
    if (z0 > 3.6) { const lz = z1 - 0.3, [lx, ly] = at([x0 - side * 0.72, 3.0, lz]); lamps.push({ x: lx, y: ly, s: lens / lz / 100, z: lz, side }); }
    return s;
  };

  /* what stands on each side, far ones first */
  const fronts: { z: number; draw: () => string }[] = [];
  for (const side of [-1, 1]) { let z = (o.near ?? 2.4) - (side > 0 ? 0 : 1.1), n = side > 0 ? 1 : 5; while (z < 34) { const wide = 3.9 + r() * 2.1, zz = z, i = n++, fl = 2 + Math.floor(r() * 2); fronts.push({ z: zz, draw: () => front(side, zz, wide, fl, i) }); z += wide + 0.02; } }
  const houses = fronts.sort((a, b) => b.z - a.z).map((q) => q.draw()).join("");

  /* sky */
  const cloud = (x: number, y: number, s: number, c: string, op: number) => k.glow(x, y, s, c, op, 0.22);
  const sky = `<rect width="${w}" height="${h}" fill="${k.along([[0, "#0d1119"], [0.4, "#1c2430"], [0.72, "#3a3d45"], [0.92, "#6a5648"], [1, "#7c5f46"]], 0, 0, 0, o.y)}"/>`
    + [[-0.3, 0.2, 0.5, "#46505e", 0.5], [0.34, 0.12, 0.6, "#080b11", 0.7], [0.1, 0.4, 0.5, "#56555a", 0.5], [-0.16, 0.55, 0.4, "#141922", 0.6], [0.26, 0.62, 0.42, "#8a6a50", 0.45], [-0.4, 0.05, 0.5, "#080b11", 0.6]].map(([x, y, s, c, op]) => cloud(o.x + (x as number) * w, o.y * (y as number), (s as number) * w, c as string, op as number)).join("");
  const mx = o.x + drift(FAR) * lens / FAR, u = lens / FAR;
  /* rooftops on the hill, then the bank across the end of the lane */
  let ridge = "";
  for (const [n, tone, up] of [[0, "#3b3e46", 13], [1, "#33353c", 9]] as const) { let p = d`M0 ${o.y + 20}`, x = -20; while (x < w + 30) { const a = 26 + r() * 50, t = o.y - u * (up + r() * 7) - Math.abs(x - mx) * (n ? 0.05 : 0.09); p += d`L${x} ${t + 26}L${x + a * 0.5} ${t}L${x + a} ${t + 24}`; if (r() > 0.6) p += d`V${t - 12}h7V${t + 30}`; x += a; } ridge += patch(`${p}V${o.y + 20}Z`, tone, 0.85); }
  const bank = k.glow(mx, o.y - u * 6, u * 26, "#b07a48", 0.45) + move(mx, o.y + u * eye, patch("M-62 0V-104H-46V-122H-32V-140H-17V-158H17V-140H32V-122H46V-104H62V0Z", "#4b4744") + patch("M-9 -158V-186H9V-158Z", "#4b4744") + patch("M-13 -184L0 -204L13 -184Z", "#3b3d43") + patch("M-62 0V-104H-46V-122H-32V-140H-17V-158H-6V0Z", "#2f3036", 0.5)
    + `<circle cx="0" cy="-104" r="15" fill="#d79a52"/>` + wire("M0 -119V-89M-15 -104H15M-10 -114L10 -94M10 -114L-10 -94", "#2c2621", 2.2) + [-44, -29, 29, 44].map((x) => patch(d`M${x - 4.5} -52V-74Q${x} -84 ${x + 4.5} -74V-52Z`, "#d08c44")).join("") + patch("M-15 0V-34Q-14 -54 0 -55Q14 -54 15 -34V0Z", "#17241d") + patch("M-9 0V-32Q-8 -46 0 -47Q8 -46 9 -32V0Z", EMBER, 0.75), u / 9.2) + k.glow(mx, o.y - u * 0.4, u * 7, EMBER, 0.42);

  /* wet cobbles, row by row */
  let ground = patch(d`M0 ${o.y}H${w}V${h}H0Z`, k.along([[0, "#5b4a3e"], [0.12, "#2b2726"], [0.5, "#17181b"], [1, "#0c0d10"]], 0, o.y, 0, h)), first = 1.05;
  while (at([0, 0, first])[1] > h + 30) first += 0.05;
  for (let z = first, row = 0; z < 17; z += 0.17 + z * 0.012, row++) {
    const tones = ["", "", "", ""], [, e] = at([0, 0, z + 0.13 + z * 0.01]), hh = Math.max(1, at([0, 0, z])[1] - e); let shine = "";
    for (let x = -half - 0.5 + (row % 2) * 0.13; x < half + 0.5; ) {
      const cw = 0.2 + r() * 0.12 + z * 0.012, [a] = at([x, 0, z]), [c] = at([x + cw - 0.035, 0, z]), t = r();
      if (c > -10 && a < w + 10) {
        tones[Math.floor(r() * 4)] += d`M${a + hh * 0.42} ${e + hh / 2 + (r() - 0.5) * hh * 0.12}H${Math.max(a + hh * 0.42 + 0.1, c - hh * 0.42)}`;
        if (z < 9 && t > 0.35) shine += d`M${a + (c - a) * 0.24} ${e + hh * 0.2}Q${(a + c) / 2} ${e + hh * 0.06} ${c - (c - a) * 0.24} ${e + hh * 0.22}`;
      }
      x += cw;
    }
    tones.forEach((p, i) => { if (p) ground += wire(p, mist(["#403d3a", "#2f2e2e", "#262628", "#1c1d20"][i], z * 0.8), hh * 0.86); });
    if (shine) ground += wire(shine, "#9a8c78", Math.min(2.4, hh * 0.09), 0.42);
  }
  /* light lying on the wet */
  const pools = lamps.filter((l) => l.z < 26).map((l) => { const [, gy] = at([0, 0, l.z]), len = (h - gy) * 0.55 + 20, x = l.x - l.side * 60 * l.s; return d`<ellipse cx="${x}" cy="${gy + len * 0.42}" rx="${46 * l.s}" ry="${len * 0.62}" fill="${k.halo("#e08c3c", 0.5)}"/>` + k.glow(x, gy, 300 * l.s, "#c9772e", 0.4, 0.2) + Array.from({ length: 7 }, () => { const yy = gy + 4 + r() * len * 0.9, ww = (10 + r() * 34) * l.s; return d`<ellipse cx="${x + (r() - 0.5) * 60 * l.s}" cy="${yy}" rx="${ww}" ry="${Math.max(0.8, ww * 0.1)}" fill="#ffcf8a" fill-opacity="${String(Math.round((0.25 + r() * 0.4) * 100) / 100)}"/>`; }).join(""); }).join("");
  const middle = k.glow(mx, o.y + (h - o.y) * 0.22, w * 0.13, "#d8955a", 0.42, 1.1) + k.glow(mx, o.y + (h - o.y) * 0.12, w * 0.05, EMBER, 0.3, 1.6);

  const lantern = (l: (typeof lamps)[number]) => k.glow(l.x, l.y + 34 * l.s, 210 * l.s, "#e8923e", 0.55) + move(l.x, l.y, (l.side > 0 ? flipX : same)(wire("M-72 -12H0V6M-72 22Q-30 20 -8 -10", "#0e0e10", 7)) + patch("M-24 14H24L18 66H-18Z", "#ffb45a") + `<ellipse cx="0" cy="44" rx="13" ry="20" fill="#fff0c8"/>` + patch("M-28 14L0 -10L28 14Z", IRON) + wire("M-24 14L-18 66H18L24 14M0 14V66M-21 40H21", "#0e0e10", 4) + wire("M-28 14L0 -10L28 14", "#5a5348", 2) + patch("M-20 66H20L12 74H-12Z", IRON), l.s) + k.glow(l.x, l.y + 40 * l.s, 60 * l.s, LAMP, 0.8);
  const haze = [[0, 0.0, 0.42, 0.34], [-0.2, 0.05, 0.3, 0.28], [0.22, 0.04, 0.34, 0.26]].map(([x, y, s, op]) => k.glow(mx + x * w, o.y + y * h, s * w, "#77685c", op, 0.2)).join("");
  return sky + ridge + bank + k.glow(mx, o.y, w * 0.26, "#8a7462", 0.5, 0.3) + ground + houses + pools + middle + haze + lamps.sort((a, b) => b.z - a.z).map(lantern).join("");
}
/** Joins neighbouring patches of one colour, which halves the file. */
export const tidy = (svg: string) => svg.replace(/(?:<path d="[^"]*" fill="(#\w+)"\/>)(?:<path d="[^"]*" fill="\1"\/>)+/g, (run, c: string) => `<path d="${[...run.matchAll(/ d="([^"]*)"/g)].map((m) => m[1]).join("")}" fill="${c}"/>`);
const same = (s: string) => s, flipX = (s: string) => `<g transform="scale(-1 1)">${s}</g>`;
/** Trade emblems for the hanging boards. */
const EMBLEM = (n: number) => [
  '<path d="M-26 90L22 34" stroke="#g" stroke-width="7" stroke-linecap="round"/><path d="M30 26l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#g"/>',
  '<path d="M-22 40Q0 52 22 40Q30 74 0 100Q-30 74 -22 40Z" fill="none" stroke="#g" stroke-width="5"/><circle cx="-9" cy="62" r="7" fill="#g"/><circle cx="9" cy="62" r="7" fill="#g"/>',
  '<path d="M-14 38Q0 48 14 38L32 54L22 66L17 60V96H-17V60L-22 66L-32 54Z" fill="#g"/>',
  '<circle cx="0" cy="63" r="28" fill="none" stroke="#g" stroke-width="6"/><path d="M0 44V63L14 72" stroke="#g" stroke-width="6" fill="none"/>',
  '<path d="M-20 98L-10 60Q-22 50 -10 34H10Q22 50 10 60L20 98Z" fill="none" stroke="#g" stroke-width="6"/>',
][n % 5];
