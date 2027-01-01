/** An ear, in millimetres: origin where it grows from the head, x out of the head, y up, z to the face. Rings run from the canal to the rim and round behind. */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const RHO = [0, 0.26, 0.4, 0.5, 0.63, 0.77, 0.88, 0.97, 1.02, 0.94, 0.7];
/** The rim, from the back of the ear over the top to the face and round by the lobe: back, up. */
const RIM: [number, number][] = [[22, 8], [20.5, 19], [14.5, 28.5], [5, 32.5], [-4, 29], [-9, 20], [-10.5, 9], [-9.5, -2], [-9, -12], [-10, -21], [-7, -28.5], [0.5, -31], [8, -27.5], [13.5, -18.5], [17.5, -8.5], [20.5, 0]];
/** How far each ring stands out: the rolled rim with its groove, the smooth lobe, the front edge that melts into the cheek, the root of the rim. */
const ROLL = [-9, -8.5, -6, 0.5, 4.4, -2.6, 2.2, 4.4, 2, -3.5, -8], LOBE = [-10, -7, 0, 2, 1.6, 1.2, 1.2, 0.8, -0.6, -3.6, -6], FRONT = [-10, -8.5, -4, -1.5, -1.2, -2, -3.2, -5, -7, -9, -12], ROOT = [-9, -5.5, -3, -1.5, 0, 1.2, 1, -2.5, -5.5, -7.5, -9.5];
const bell = (i: number, at: number, w: number) => { let d = Math.abs(i - at); d = Math.min(d, 16 - d) / w; return Math.exp(-d * d); };
/** Points round, and how many rings to step over. */
export function ear(around: number, skip: number): { pos: number[]; idx: number[]; ring: number[] } {
  const rings = RHO.map((_, i) => i).filter((i) => i % skip === 0 || i === 8 || i === 10), pos: number[] = [], idx: number[] = [], ring: number[] = [];
  const rim = (f: number, c: 0 | 1) => { const i = Math.floor(f), t = f - i, p = (k: number) => RIM[(i + k + 16) % 16][c], [a, b, d, g] = [p(-1), p(0), p(1), p(2)]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - g) * t * t + (3 * b - a - 3 * d + g) * t * t * t); };
  for (const r of rings) for (let i = 0; i < around; i++) {
    const f = (i / around) * 16, k = RHO[r], lobe = bell(f, 11, 1.8), flap = bell(f, 8.2, 2.1), tragus = bell(f, 8.1, 0.95), root = bell(f, 5.4, 2), u = lerp(3, rim(f, 0), k), v = lerp(-3, rim(f, 1), k);
    let h = lerp(ROLL[r], LOBE[r], lobe); h = lerp(h, ROOT[r], root); h = lerp(h, FRONT[r], flap) + ([0, 0, 1.5, 5, 6, 2.5][r] ?? 0) * tragus;
    // The inner ridge forks towards the top with a shallow dip between, and the rim runs on into the hollow above the canal.
    if (r > 2 && r < 6) h += 2.4 * bell(f, 1.6, 0.8) - 2.6 * bell(f, 2.7, 0.8) + 2 * bell(f, 4, 0.8) * (r === 5 ? 1.4 : 0.4);
    if (r > 0 && r < 5) h += [0, 4, 4.2, 2.4, 1][r] * bell(f, 6.3, 0.8);
    // The whole ear leans out to the back and lies back a little at the top.
    const flare = 0.25, x = h * Math.cos(flare) + (u + 9) * Math.sin(flare), z = -(u + 2) * Math.cos(flare) + h * Math.sin(flare), lean = 0.16;
    pos.push(x, v * Math.cos(lean) + z * Math.sin(lean) * 0.6, z * Math.cos(lean) - v * Math.sin(lean)); ring.push(r);
  }
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < around; i++) { const a = j * around + i, b = j * around + ((i + 1) % around), c = a + around, d = b + around; if (j > 0) idx.push(a, d, b); idx.push(a, c, d); }
  return { pos, idx, ring };
}
