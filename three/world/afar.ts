/**
 * Plain copies of detailed models, for when they stand well down the lane. Corners that share a small
 * cube of space are pulled together and every triangle that vanishes is dropped, so nothing opens
 * up and nothing changes colour; only the bevels, nail heads and thin edges go.
 */
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, SkinnedMesh, InstancedMesh, type Object3D } from "three";

/** How much further away everything is treated as being: above 1 on a machine that is struggling, so plain copies come sooner. */
export const haste = { value: 1 };
/** `cell` is metres; above `chin` it is a third of that, since a face is made of small things. The copy borrows every attribute but position from the original. */
export function plainer(g: BufferGeometry, cell: number, chin = Infinity): BufferGeometry {
  const at = g.attributes.position, n = at.count, src = at.array as Float32Array, pos = new Float32Array(n * 3), index = g.index;
  let size = 1; while (size < n * 2) size *= 2;
  const mask = size - 1, table = new Int32Array(size).fill(-1), lead = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const k = (src[i * 3 + 1] > chin ? 3 : 1) / cell, x = Math.round(src[i * 3] * k), y = Math.round(src[i * 3 + 1] * k), z = Math.round(src[i * 3 + 2] * k);
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask, hit = -1;
    while ((hit = table[h]) >= 0) {
      if (Math.round(src[hit * 3] * k) === x && Math.round(src[hit * 3 + 1] * k) === y && Math.round(src[hit * 3 + 2] * k) === z) break;
      h = (h + 1) & mask;
    }
    if (hit < 0) table[h] = hit = i;
    lead[i] = hit; pos[i * 3] = src[hit * 3]; pos[i * 3 + 1] = src[hit * 3 + 1]; pos[i * 3 + 2] = src[hit * 3 + 2];
  }
  const total = index ? index.count : n, keep: number[] = [];
  for (let i = 0; i < total; i += 3) {
    const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
    if (lead[a] !== lead[b] && lead[b] !== lead[c] && lead[a] !== lead[c]) keep.push(a, b, c);
  }
  const out = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, name === "position" ? new BufferAttribute(pos, 3) : a);
  out.setIndex(new BufferAttribute(new Uint32Array(keep), 1)); out.boundingSphere = g.boundingSphere;
  return out;
}

export type Afar = { /** `far` shows the plain copies; `remote` also puts away heaps of small instanced things. */ set(far: boolean, remote?: boolean, /** So far down the lane that only the outline counts. */ distant?: boolean, /** Little more than a shape in the fog. */ dim?: boolean): void; dispose(): void };
/** Prepares plain copies of every heavy, still mesh under `root`. */
export function makeAfar(root: Object3D, cell: number, least = 3000, /** Wizards too, whose skeleton drives the plain copy just as well: the height of the chin. */ chin?: number): Afar {
  const pairs: { mesh: Mesh; near: BufferGeometry; far: BufferGeometry; distant: BufferGeometry; dim: BufferGeometry }[] = [], heaps: InstancedMesh[] = []; let now = 0;
  root.traverse((o) => {
    if (o instanceof InstancedMesh && o.count > 60) heaps.push(o);
    if (!(o instanceof Mesh) || (o instanceof SkinnedMesh && chin === undefined) || !(o.material instanceof MeshStandardMaterial)) return;
    const near = o.geometry as BufferGeometry, count = (near.index ? near.index.count : near.attributes.position.count) / 3;
    if (count * (o instanceof InstancedMesh ? o.count : 1) < least || count < 60 || Object.keys(near.morphAttributes).length || "isInstancedBufferGeometry" in near) return;
    if (!near.boundingSphere) near.computeBoundingSphere();
    pairs.push({ mesh: o, near, far: plainer(near, cell, chin), distant: plainer(near, cell * 2.6, chin), dim: plainer(near, cell * 4.2, chin) });
  });
  const set = (far: boolean, remote = false, distant = false, dim = false) => { const want = far ? (dim ? 3 : distant ? 2 : 1) : 0; for (const h of heaps) h.visible = !remote; if (want !== now) { now = want; for (const p of pairs) p.mesh.geometry = [p.near, p.far, p.distant, p.dim][want]; } };
  return { set, dispose() { set(false); for (const p of pairs) { p.far.dispose(); p.distant.dispose(); p.dim.dispose(); } pairs.length = 0; } };
}
