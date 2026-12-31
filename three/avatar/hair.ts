/** Hair: a close cap on the skull, and over it many tapered clumps combed along their own paths. */
import { BufferGeometry, Vector3 } from "three";
import { HAIRS, HAIR_COLORS, type Look } from "@/lib/look";
import { dye, STUFF } from "./dye";
import { HEAD } from "./face";
import { B, brow3, HAT, hatRadius, headDepth, headWidth, headY, robeAt, type Body } from "./rig";
import { blob, clamp, grid, lerp, lock, mat, mix, smooth, type Bind, type Kit, type P3, type Paint } from "./sculpt";

type ClumpOptions = { r?: number; taper?: number; flat?: number; face?: P3; root?: number; steps?: number; sides?: number; /** Steps that no machine may thin: spirals need them. */ rings?: number };

export function buildHair(k: Kit, b: Body, look: Look, hatted: boolean): void {
  const { matte, s } = k, H = b.head, U = H.w / 0.2, style = HAIRS[look.hair], base = dye(HAIR_COLORS[look.hairColor], "hair");
  const deep = mix(base, "#0e0a08", 0.55), light = mix(base, "#b9a684", 0.22), hat = mat([0, H.h * HAT.y, -0.02], HAT.tilt), unhat = hat.clone().invert(), room = hatRadius(b) * 0.9, hy = headY(b);
  const wild = (n: number) => { const x = Math.sin(n * 127.1 + look.hair * 13.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  /** Under a hat, anything above the brim is tucked neatly inside it. */
  const tuck = (g: BufferGeometry): BufferGeometry | null => {
    if (!hatted) return g;
    const P = g.attributes.position, p = new Vector3(); let seen = false;
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(unhat);
      if (p.y < 0.01) seen = true;
      const r = Math.hypot(p.x, p.z), max = lerp(room * 1.6, room, smooth(-0.09, -0.005, p.y));
      if (r > max && p.y > -0.09) { p.x *= max / r; p.z *= max / r; }
      if (p.y > 0) p.y *= 0.12;
      p.applyMatrix4(hat); P.setXYZ(i, p.x, p.y, p.z);
    }
    if (!seen) { g.dispose(); return null; }
    g.computeVertexNormals();
    return g;
  };
  const bind: Bind = (p, _u, _v, set) => {
    const y = p.y - HEAD.at.elements[13], z = p.z - HEAD.at.elements[14], d = Math.hypot(p.x / H.w, y / H.h, z / H.d), w = hatted ? 0.7 * smooth(-0.3, -1.6, y / H.h) : smooth(1.1, 1.8, d);
    const rest = smooth(b.neckY + 0.03, b.neckY - 0.12, p.y) * 0.75;
    set(B.head, (1 - w) * (1 - rest)); set(B.hair, w * (1 - rest)); set(B.chest, rest);
  };
  const add = (g: BufferGeometry, paint: Paint, strands: number) => { const t = tuck(g); if (t) matte.add(t, paint, bind, { at: HEAD.at, mat: "fur", strands }); };
  // Fewer clumps on small machines, so each covers more.
  const cover = clamp(Math.pow(96 / s(100), 0.42), 1, 1.4); let seed = 0;
  const clump = (pts: P3[], o: ClumpOptions = {}) => {
    const tone = wild(++seed) * 0.16, r = (o.r ?? 0.024) * 0.8 * U * cover * (1 + 0.14 * wild(seed + 0.5)), taper = o.taper ?? 0.86, root = o.root ?? 0.45;
    add(lock(pts, (t) => r * (0.22 + 0.78 * smooth(0, 0.24, t)) * (0.7 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05))) * (1 - taper * Math.pow(t, 2.2)), { sides: s(o.sides ?? 8, 7), steps: o.rings ?? s(o.steps ?? 10, 6), crisp: o.rings !== undefined, flat: o.flat ?? 0.5, face: o.face ?? [0, 0.2, 1], groove: [3, 0.2] }),
      (c, _p, _u, v) => c.copy(deep).lerp(base, clamp(1 - root + smooth(0, 0.45, v) * root + tone)).lerp(light, clamp(0.5 * smooth(0.4, 1, v) + tone)), 10);
  };
  /** Point on the skull: angle round from the front, height -1..1, lift outward in metres. */
  const at = (a: number, yn: number, lift = 0): P3 => { const l = headWidth(b, clamp(yn, -0.99, 0.99)), c = Math.cos(a), d = headDepth(b, yn, c > 0); return [Math.sin(a) * (l * H.w + lift * U), yn * H.h + lift * U * Math.max(0, yn), (c > 0 ? brow3(Math.sin(a)) : c) * l * d + c * lift * U]; };
  /** Hanging hair stands off the shoulders instead of passing through them. */
  const clear = (p: P3, gap = 0.02): P3 => { const h = (b.neckY - (p[1] + hy)) / (b.neckY - b.hemY); if (h < -0.02) return p; const a = Math.atan2(p[0], p[2]), v = robeAt(b, a, clamp(h, 0, 1), gap + 0.022, new Vector3()), r = Math.hypot(p[0], p[2]), R = Math.hypot(v.x, v.z); return r < R ? [v.x, p[1], v.z - 0.02] : p; };
  const looks = (a: number): P3 => [Math.sin(a), 0.15, Math.cos(a)];
  /** Close shell. The hairline height varies by angle; below it the shell dives under the skin. */
  const cap = (front: number, side: number, back: number, puff = 0.012) => add(grid(s(40, 22), s(20, 12), (u, v, o) => {
    const a = u * Math.PI * 2 + Math.PI, c = Math.cos(a), yn = Math.cos(v * Math.PI * 0.95), line = (c > 0 ? lerp(side, front, smooth(0.1, 0.8, c)) : lerp(side, back, smooth(0, 0.8, -c))) + (s(100) > 80 ? 0.035 * Math.sin(a * 11) + 0.02 * Math.sin(a * 23) : 0.03 * Math.sin(a * 5 + 1));
    const out = smooth(line - 0.07, line + 0.09, yn), l = headWidth(b, clamp(yn, -0.9999, 0.9999)), k2 = lerp(c > 0.1 ? 0.8 : 0.94, 1 + (puff * U) / H.w, out);
    o.set(Math.sin(a) * l * H.w * k2, yn * H.h * k2, (c > 0 ? brow3(Math.sin(a)) : c) * l * headDepth(b, yn, c > 0) * k2);
  }, true), (c, p) => c.copy(deep).lerp(base, 0.35 + 0.3 * smooth(0.2, 1, p.y / H.h)), 90);

  if (style === "none") {
    // Three hairs, combed with great care.
    if (!hatted) for (let i = 0; i < 4; i++) clump([at(-0.9 + i * 0.12, 0.84, 0), [-0.03 * U + i * 0.012, H.h * 1.03, 0.045 - i * 0.022], [0.05 * U + i * 0.01, H.h * (1.02 + 0.01 * i), 0.05 - i * 0.026], at(1.1 + i * 0.1, 0.8, 0.012)], { r: 0.0045, flat: 0.7, sides: 5 });
    return;
  }
  if (style === "bob") {
    cap(0.5, 0.05, -0.55);
    // Falls from a side parting, and turns under at the jaw.
    for (let row = 0; row < 2; row++) { const n = s(48 - row * 8, 18);
      for (let i = 0; i < n; i++) {
        const w = wild(i + row * 40), a = lerp(0.95, Math.PI * 2 - 0.95, (i + 0.5 * row + 0.3 * w) / (n - 0.5)), end = -0.86 + 0.1 * w - 0.05 * row, sx = Math.sin(a), cz = Math.cos(a), P = Math.max(H.w, H.d) + 0.024 * U, top: P3 = [0.045 * U + sx * 0.035 * U, H.h * (1.03 + 0.03 * row), cz * 0.05 * U];
        clump([top, at(a, 0.93, 0.03 + 0.01 * row), at(a, 0.7, 0.03 + 0.01 * row), at(a, 0.15, 0.03 + 0.012 * row), [sx * P * 0.99, -H.h * 0.45, cz * P * 1.0], [sx * P * 0.95, H.h * (end + 0.12), cz * P * 0.96], [sx * P * 0.8, H.h * end, cz * P * 0.82]], { r: 0.024 - row * 0.003 + 0.004 * w, taper: 0.72, flat: 0.62, face: looks(a), steps: 12 });
      } }
    for (let i = 0; i < 15; i++) { const t = i / 14, a0 = lerp(-0.1, 0.35, t), a1 = lerp(-1.02, 0.95, t); clump([[0.045 * U, H.h * 1.03, 0.05 * U], at(lerp(a0, a1, 0.45), 0.84, 0.026), at(a1 * 0.95, 0.56, 0.026), at(a1 * 1.06, 0.33 - 0.06 * Math.abs(t - 0.4) * 2 + 0.03 * wild(i), 0.014)], { r: 0.021, face: looks(a1) }); }
    return;
  }
  if (style === "curls") {
    cap(0.52, 0.05, -0.62, 0.01);
    // Heavy waves that all leave the crown and fall with the skull, each lying over the last, ends breaking away.
    const n = s(148, 92);
    for (let i = 0; i < n; i++) {
      const w = wild(i), w2 = wild(i * 3 + 11), root = 0.985 - Math.pow((i + 0.5) / n, 0.9) * 1.12 + 0.03 * w2, a = i * 2.399963 + 0.4 + 0.25 * w, front = Math.cos(a);
      if ((front > 0.3 && root < 0.56) || (front > -0.05 && root < 0.04)) continue;
      const fore = smooth(0.1, 0.7, front), high = smooth(-0.1, 0.9, root), fall = lerp(0.5, 0.6, high) * (1 + 0.24 * w) * (1 - 0.38 * fore * (1 - 0.5 * high)), comb = 0.2 * Math.sin(a * 2 + 0.7) + 0.22 * w2, amp = 0.06 + 0.03 * wild(i + 2), turn = i * 2.1, pts: P3[] = [];
      for (let k = 0; k <= 5; k++) { const t = k / 5, wave = Math.sin(t * 6.4 + turn); pts.push(at(a + comb * t + amp * wave * (0.4 + t), root - fall * t * (0.6 + 0.4 * t), 0.006 + 0.016 * high + 0.02 * Math.sin(t * Math.PI * 0.85) + (0.006 + 0.014 * Math.max(0, w)) * t * t * (1 + wave))); }
      clump(pts, { r: 0.0235, taper: 0.92, flat: 0.5, sides: 7, steps: 11, face: looks(a), root: 0.55 });
    }
    // Hairs that will not be told.
    for (let i = 0; i < s(34, 16); i++) { const a = i * 2.399963, y = 0.98 - ((i * 0.618) % 1) * 1.15, w = wild(i + 60); if (Math.cos(a) > 0.2 && y < 0.55) continue; clump([at(a, y, 0.02), at(a + 0.16 * w, y - 0.1, 0.045), at(a + 0.34 * w, y - 0.16 + 0.1 * w, 0.066 + 0.02 * w)], { r: 0.0055, taper: 0.95, sides: 5, steps: 6, face: looks(a) }); }
    return;
  }
  if (style === "spikes") {
    cap(0.5, 0.04, -0.6, 0.016);
    // Slept on, then rained on: short tufts, all blown the same way and none agreeing.
    const n = s(132, 60);
    for (let i = 0; i < n; i++) {
      const y = 1 - ((i + 0.5) / n) * 1.55, a = i * 2.399963 + 1.1, front = Math.cos(a);
      if ((front > 0.25 && y < 0.5) || (front > -0.1 && y < 0.0)) continue;
      const w = wild(i), len = (0.055 + 0.045 * smooth(-0.2, 0.9, y) + 0.018 * w) * U, p = at(a, y, 0.002), sx = Math.sin(a), cz = Math.cos(a), lift = smooth(-0.3, 0.7, y), lean = 0.45 + 0.35 * wild(i + 5);
      clump([p, [p[0] + sx * len * 0.42 + lean * len * 0.15, p[1] + len * 0.42 * lift, p[2] + cz * len * 0.42], [p[0] + sx * len * 0.6 + lean * len * 0.55, p[1] + len * (0.85 * lift - 0.3 * (1 - lift)), p[2] + cz * len * 0.62 - 0.01], [p[0] + sx * len * 0.6 + lean * len * 1.05, p[1] + len * (0.95 * lift - 0.62 * (1 - lift) + 0.12 * w), p[2] + cz * len * 0.7 - 0.012 + 0.02 * wild(i + 3)]], { r: 0.0205, taper: 0.95, flat: 0.55, face: looks(a), steps: 8 });
    }
    return;
  }
  if (style === "bun") {
    cap(0.5, 0.04, -0.7, 0.014);
    const c: P3 = [0.012, H.h * 0.98, -H.d * 0.55], n = s(40, 20);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.1, front = Math.cos(a), y = front > 0 ? lerp(0.08, 0.5, smooth(0.1, 0.8, front)) : lerp(0.08, -0.62, smooth(0, 0.8, -front)); clump([at(a, y, 0.002), at(a * 1.0, lerp(y, 0.8, 0.45), 0.014), at(a, 0.86, 0.02), [c[0] + Math.sin(a) * 0.035 * U, c[1] - 0.02, c[2] + Math.cos(a) * 0.03 * U + 0.015]], { r: 0.026, taper: 0.55, flat: 0.4, face: looks(a), root: 0.3 }); }
    if (!hatted) {
      // Three ropes wound round each other, pinned with a turned stick.
      for (let q = 0; q < 5; q++) { const pts: P3[] = [], R = (0.07 - q * 0.011) * U, off = q * 1.26; for (let j = 0; j <= 14; j++) { const g = (j / 14) * Math.PI * 2.1 + off; pts.push([c[0] + Math.cos(g) * R, c[1] + (0.012 + q * 0.0125 + 0.008 * Math.sin(g * 2 + q)) * U, c[2] + Math.sin(g) * R]); } clump(pts, { r: 0.031, taper: 0.35, flat: 0.85, steps: 20, sides: 8, face: [0, 1, 0], root: 0.2 }); }
      add(lock([[c[0] - 0.1 * U, c[1] + 0.012, c[2] + 0.03], [c[0] + 0.11 * U, c[1] + 0.062 * U, c[2] - 0.015]], (t) => 0.0052 * U * (1 - 0.4 * t), { sides: 6, steps: 5 }), "#3c281b", 3);
      matte.add(blob(0.0095 * U, 0.0095 * U, 0.0095 * U, 9, 7), STUFF.brass, B.head, { at: mat([c[0] - 0.103 * U, c[1] + 0.011, c[2] + 0.0305]), mat: "brass" });
    }
    for (const e of [1, -1]) for (let i = 0; i < 3; i++) clump([at(e * (1.06 + i * 0.1), 0.42 - i * 0.08, 0.002), at(e * (1.24 + i * 0.07), 0.1, 0.009), at(e * (1.27 + 0.06 * i), -0.14, 0.006 + 0.003 * i), at(e * (1.18 + 0.1 * i), -0.34 + 0.06 * i * e, 0.012)], { r: 0.0068, face: looks(e * 1.1) });
    return;
  }
  if (style === "long") {
    cap(0.52, 0.05, -0.75, 0.014);
    // Centre parting; two layers of slow waves down the back, and a fall either side of the face.
    for (let row = 0; row < 2; row++) { const n = s(38 - row * 6, 18);
      for (let i = 0; i < n; i++) {
        const a = lerp(1.05, Math.PI * 2 - 1.05, (i + 0.5 * row) / (n - 0.5)), w = wild(i + row * 31), sx = Math.sin(a), cz = Math.cos(a), len = (0.3 + 0.035 * w - row * 0.05) * U, wave = 0.013 * U, P = Math.max(H.w, H.d) + (0.018 + 0.012 * row) * U, pt = (t: number, r: number): P3 => clear([sx * P * r + Math.sin(t * 9 + i * 1.3) * wave * cz, -H.h * 0.35 - len * t, cz * P * r - Math.sin(t * 9 + i * 1.3) * wave * sx], 0.012 + 0.012 * row);
        clump([[0.01 + sx * 0.02, H.h * (1.03 + 0.025 * row), cz * 0.075 * U], at(a, 0.93, 0.024 + 0.01 * row), at(a, 0.72, 0.026 + 0.01 * row), at(a, 0.22, 0.026 + 0.012 * row), pt(0, 1), pt(0.33, 0.98), pt(0.66, 0.95), pt(1, 0.9)], { r: 0.032 - row * 0.004, taper: 0.8, flat: 0.56, face: looks(a), steps: 17 });
      } }
    for (const e of [1, -1]) for (let i = 0; i < 5; i++) {
      const w = wild(i + e * 7), a = e * (0.72 + i * 0.11), x = (q: number) => e * (H.w * q + (0.012 + i * 0.004) * U), z = H.d * (0.62 - i * 0.12);
      clump([[0.006 * e, H.h * 1.03, (0.08 - i * 0.012) * U], at(e * (0.42 + i * 0.13), 0.82, 0.02), at(a * 1.12, 0.36, 0.022), [x(1.0), -H.h * 0.3, z], clear([x(0.93), -H.h * 1.0, z + 0.03 * U + 0.01 * w], 0.02), clear([x(1.0), -H.h * 1.55, z + 0.025 * U], 0.024), clear([x(0.86), -H.h * (2.05 + 0.18 * w), z + 0.04 * U], 0.024)], { r: 0.0235, taper: 0.85, flat: 0.5, face: looks(a), steps: 17 });
    }
    return;
  }
  // swoop: brushed up off one temple, over, and down the other side.
  cap(0.5, 0.04, -0.6, 0.016);
  const rows = s(12, 8), per = s(7, 5);
  for (let i = 0; i < rows; i++) for (let j = 0; j < per; j++) {
    const q = i / (rows - 1), r = j / Math.max(1, per - 1), w = wild(i * 7 + j), z = H.d * lerp(0.82, -0.75, q), high = 1.1 + 0.2 * (1 - q) - 0.05 * j + 0.03 * w, x0 = lerp(-0.72, 0.1, r), fore = (1 - q) * 0.035 * U;
    const yRoot = Math.max(q < 0.25 ? 0.5 : 0.3, Math.sqrt(Math.max(0, 1 - x0 * x0 - (z / H.d) ** 2 * 0.8)) * 0.96);
    clump([[H.w * x0, H.h * yRoot, z * 0.86], [H.w * (x0 + 0.16), H.h * (yRoot + 0.18 * high), z + fore], [H.w * (x0 + 0.55), H.h * (high + 0.04), z + fore * 1.1], [H.w * (0.82 + 0.1 * r), H.h * (0.78 + 0.05 * w), z + fore * 0.5], [H.w * (1.09 + 0.05 * w), H.h * (0.34 - 0.2 * q + 0.08 * w), z * 0.86]], { r: 0.0285 + 0.004 * w, taper: 0.85, flat: 0.55, face: [0.2, 1, 0.3], steps: 11, sides: 10 });
  }
  for (const e of [1, -1]) for (let i = 0; i < 5; i++) { const a = e * (1.15 + i * 0.17); clump([at(a, 0.5, 0.008), at(a, 0.2, 0.014), at(a * 0.99, -0.12 - 0.05 * i, 0.01), at(a * 0.97, -0.3 - 0.05 * i, 0.002)], { r: 0.015, face: looks(a), flat: 0.4 }); }
  const n = s(13, 8);
  for (let i = 0; i < n; i++) { const a = 1.85 + (i * (Math.PI * 2 - 3.7)) / (n - 1); clump([at(a, 0.75, 0.012), at(a, 0.25, 0.02), at(a, -0.3, 0.018), at(a + 0.05 * wild(i), -0.72 + 0.07 * wild(i + 2), 0.012)], { r: 0.027, face: looks(a), flat: 0.42 }); }
}
