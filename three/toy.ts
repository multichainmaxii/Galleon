/**
 * How scenery asks for a surface. Name a real material with `mat` and give it a natural colour;
 * three/surface.ts supplies the grain, relief, damp and lamplight. mergeToy bakes many pieces,
 * each with its own material, into one draw call.
 */
import { BufferAttribute, Color, MeshStandardMaterial, type BufferGeometry, type ColorRepresentation, type Matrix4 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { dress, matIndex, type Mat } from "./surface";
export type { Mat } from "./surface";

/** Soot, oak, iron and candlelight. `witchfire` and `mint` belong to burns and live things only. */
export const PALETTE = {
  ink: "#15161c", night: "#1c2230", violet: "#3f3850", orchid: "#6b4a5e", rose: "#7d3b3a", peach: "#b58a63",
  gold: "#c99a3f", brass: "#a87b3c", cream: "#cdbb95", mint: "#7fd6a4", witchfire: "#3dff8f", emerald: "#1f5a44",
  teal: "#2e4c50", sky: "#6d88a0", timber: "#4a3324", bark: "#2e231c", stone: "#77736a", cobble: "#5a5853",
} as const;

export type ToyOptions = {
  mat?: Mat; rough?: number; metal?: number; glow?: ColorRepresentation; glowPower?: number;
  /** Soot, damp and wear, 0 to 1. */ paint?: number; rim?: number; relief?: number;
  /** How much rain shows on upward faces, 0 to 1. */ wetness?: number;
  /** Colours and materials come from mergeToy. */ vertex?: boolean;
  transparent?: boolean; opacity?: number; side?: 0 | 1 | 2; flat?: boolean;
};
const cache = new Map<string, MeshStandardMaterial>();
const finish = (m: MeshStandardMaterial, o: ToyOptions) =>
  dress(m, { mat: o.mat ?? "plain", vertex: o.vertex ?? false, grime: o.paint ?? 0.6, rim: o.rim ?? 0.5, relief: o.relief ?? 1, rough: o.rough ?? null, metal: o.metal ?? null, wetness: o.wetness ?? 1 });

export function toy(color: ColorRepresentation = "#ffffff", o: ToyOptions = {}): MeshStandardMaterial {
  const key = `${new Color(color).getHexString()}|${JSON.stringify(o)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const m = new MeshStandardMaterial({
    color, roughness: o.rough ?? 0.72, metalness: o.metal ?? 0,
    emissive: o.glow ?? "#000000", emissiveIntensity: o.glow ? (o.glowPower ?? 1) : 0,
    vertexColors: o.vertex ?? false, transparent: o.transparent ?? false, opacity: o.opacity ?? 1,
    side: o.side ?? 0, flatShading: o.flat ?? false,
  });
  finish(m, o);
  cache.set(key, m);
  return m;
}
/** A private copy, for a surface whose glow or colour is animated. The caller disposes it. */
export function toyOwn(color: ColorRepresentation, o: ToyOptions = {}): MeshStandardMaterial {
  const m = toy(color, o).clone();
  finish(m, o);
  return m;
}
export function disposeToys() {
  for (const m of cache.values()) m.dispose();
  cache.clear();
}

export type Part = { geo: BufferGeometry; color: ColorRepresentation; /** plain when left out */ mat?: Mat; at?: Matrix4 };
/** Bakes many coloured pieces into one geometry, for one draw call with toy("#fff", { vertex: true }). */
export function mergeToy(parts: Part[]): BufferGeometry {
  const c = new Color();
  const ready = parts.map(({ geo, color, mat, at }) => {
    const source = geo.clone();
    const g = source.index ? source.toNonIndexed() : source;
    if (g !== source) source.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    g.morphAttributes = {};
    if (!g.attributes.normal) g.computeVertexNormals();
    if (at) g.applyMatrix4(at);
    c.set(color);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute("color", new BufferAttribute(colors, 3));
    g.setAttribute("aMat", new BufferAttribute(new Float32Array(n).fill(matIndex(mat ?? "plain")), 1));
    return g;
  });
  const merged = mergeGeometries(ready, false);
  for (const g of ready) g.dispose();
  if (!merged) throw new Error("mergeToy: nothing to merge");
  return merged;
}
