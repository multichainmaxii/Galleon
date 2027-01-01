/**
 * How the skin of a head is woven, for one half: a sheet from crown to throat with loops let in round the eye
 * and the mouth. Everybody shares it, so one set of points is one person.
 */
/** Columns from the front middle to the back middle, rows from the crown down. */
export const COLS = 34, ROWS = 56;
/** Where the loops sit in the sheet, and how many there are from the sheet to the hole. */
export const EYE = { i0: 8, i1: 18, j0: 14, j1: 20, around: 32, rings: 8 } as const, MOUTH = { i1: 8, j0: 32, j1: 40, around: 24, rings: 8 } as const;
const grid = new Int32Array((COLS + 1) * (ROWS + 1)).fill(-1);
let n = 0;
for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
  if (i > EYE.i0 && i < EYE.i1 && j > EYE.j0 && j < EYE.j1) continue;
  if (i < MOUTH.i1 && j > MOUTH.j0 && j < MOUTH.j1) continue;
  grid[j * (COLS + 1) + i] = n++;
}
export const at = (i: number, j: number) => grid[j * (COLS + 1) + i];
/** Steps round the eye start at the inner corner and go over the top; ring 0 is the sheet, the last touches the eyeball. */
const eyeEdge: number[] = [], mid = (EYE.j0 + EYE.j1) / 2;
for (let j = mid; j > EYE.j0; j--) eyeEdge.push(at(EYE.i0, j));
for (let i = EYE.i0; i < EYE.i1; i++) eyeEdge.push(at(i, EYE.j0));
for (let j = EYE.j0; j < EYE.j1; j++) eyeEdge.push(at(EYE.i1, j));
for (let i = EYE.i1; i > EYE.i0; i--) eyeEdge.push(at(i, EYE.j1));
for (let j = EYE.j1; j > mid; j--) eyeEdge.push(at(EYE.i0, j));
const eye0 = n; n += EYE.around * EYE.rings;
export const eyeAtRing = (r: number, p: number) => { const k = ((p % EYE.around) + EYE.around) % EYE.around; return r === 0 ? eyeEdge[k] : eye0 + (r - 1) * EYE.around + k; };
/** Steps round the half mouth run from the top middle to the corner (half way) and back to the bottom middle. */
const mouthEdge: number[] = [];
for (let i = 0; i < MOUTH.i1; i++) mouthEdge.push(at(i, MOUTH.j0));
for (let j = MOUTH.j0; j < MOUTH.j1; j++) mouthEdge.push(at(MOUTH.i1, j));
for (let i = MOUTH.i1; i >= 0; i--) mouthEdge.push(at(i, MOUTH.j1));
const mouth0 = n; n += (MOUTH.around + 1) * MOUTH.rings;
export const mouthAt = (r: number, p: number) => (r === 0 ? mouthEdge[p] : mouth0 + (r - 1) * (MOUTH.around + 1) + p);
export const HALF = n;
/** On the middle line, where the two halves meet. */
export const seam = new Uint8Array(HALF);
for (let j = 0; j <= ROWS; j++) for (const i of [0, COLS]) if (at(i, j) >= 0) seam[at(i, j)] = 1;
for (let i = 0; i <= COLS; i++) seam[at(i, 0)] = 1;
for (let r = 1; r <= MOUTH.rings; r++) seam[mouthAt(r, 0)] = seam[mouthAt(r, MOUTH.around)] = 1;
/** Coarse cells, each three by three points, clockwise from outside on the +X half; `part` says how dear the cell is. */
export type Cell = { v: number[]; part: "face" | "cheek" | "eye" | "mouth" | "neck" | "back" };
export const CELLS: Cell[] = [];
const cell = (f: (a: number, b: number) => number, part: Cell["part"]) => CELLS.push({ v: [0, 1, 2].flatMap((b) => [0, 1, 2].map((a) => f(a, b))), part });
for (let j = 0; j < ROWS; j += 2) for (let i = 0; i < COLS; i += 2) {
  if (i >= EYE.i0 && i < EYE.i1 && j >= EYE.j0 && j < EYE.j1) continue;
  if (i < MOUTH.i1 && j >= MOUTH.j0 && j < MOUTH.j1) continue;
  cell((a, b) => at(i + a, j + b), j >= 48 ? "neck" : i < 20 && j >= 10 ? (i < 8 && j > 11 ? "face" : "cheek") : "back");
}
for (let r = 0; r < EYE.rings; r += 2) for (let p = 1; p < EYE.around; p += 2) cell((a, b) => eyeAtRing(r + b, p + a), "eye");
for (let r = 0; r < MOUTH.rings; r += 2) for (let p = 0; p < MOUTH.around; p += 2) cell((a, b) => mouthAt(r + b, p + a), "mouth");
/** Triangles for one half. `fine` says which cells keep all their points; where a fine cell meets a coarse one the coarse one reaches its extra points. */
export function weave(fine: (part: Cell["part"]) => boolean): number[] {
  const out: number[] = [], split = new Set<string>(), key = (a: number, b: number) => (a < b ? `${a},${b}` : `${b},${a}`);
  const sides = (v: number[]) => [[v[0], v[1], v[2]], [v[2], v[5], v[8]], [v[8], v[7], v[6]], [v[6], v[3], v[0]]];
  for (const c of CELLS) if (fine(c.part)) for (const [a, , b] of sides(c.v)) split.add(key(a, b));
  const tri = (a: number, b: number, c: number) => { if (a !== b && b !== c && c !== a) out.push(a, c, b); };
  for (const { v, part } of CELLS) {
    if (fine(part)) { for (const k of [0, 1, 3, 4]) { tri(v[k], v[k + 1], v[k + 4]); tri(v[k], v[k + 4], v[k + 3]); } continue; }
    const loop: number[] = []; for (const [a, m, b] of sides(v)) { loop.push(a); if (split.has(key(a, b))) loop.push(m); }
    if (loop.length === 4) { tri(v[0], v[2], v[8]); tri(v[0], v[8], v[6]); } else for (let k = 0; k < loop.length; k++) tri(v[4], loop[k], loop[(k + 1) % loop.length]);
  }
  return out;
}
