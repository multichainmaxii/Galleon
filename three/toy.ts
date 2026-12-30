/**
 * The house material. Everything on the Row looks like a hand-painted toy lit by
 * lanterns: a soft wrapped light that falls through a warm band into violet shadow,
 * a peach-to-aqua rim, and brushwork that is stuck to the object.
 * Use toy() for every solid surface so the street reads as one place.
 */
import { BufferAttribute, Color, MeshStandardMaterial, type BufferGeometry, type ColorRepresentation, type Matrix4 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const PALETTE = {
  ink: "#2a1746", night: "#3b1f6e", violet: "#6a3fc4", orchid: "#c86bd8", rose: "#ff7f9c", peach: "#ffb37e",
  gold: "#ffc53d", brass: "#d9943a", cream: "#fff0d2", mint: "#8ff0c4", witchfire: "#4dff9a", emerald: "#14966b",
  teal: "#1f8f9a", sky: "#69c8ff", timber: "#7a4732", bark: "#4a2a3f", stone: "#8d7bb5", cobble: "#6b5a99",
} as const;

export type ToyOptions = {
  rough?: number; metal?: number; glow?: ColorRepresentation; glowPower?: number;
  /** Strength of the painted brushwork, 0 to 1. */ paint?: number; rim?: number;
  /** Multiply by per-vertex colours (see mergeToy). */ vertex?: boolean;
  transparent?: boolean; opacity?: number; side?: 0 | 1 | 2; flat?: boolean;
};
const cache = new Map<string, MeshStandardMaterial>();

function dress(m: MeshStandardMaterial, paint: number, rim: number) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPaint = { value: paint };
    shader.uniforms.uRim = { value: rim };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vToy;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvToy = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vToy; uniform float uPaint; uniform float uRim;
float toyHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float toyNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(toyHash(i),toyHash(i+vec3(1,0,0)),f.x),mix(toyHash(i+vec3(0,1,0)),toyHash(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(toyHash(i+vec3(0,0,1)),toyHash(i+vec3(1,0,1)),f.x),mix(toyHash(i+vec3(0,1,1)),toyHash(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
float toyStroke = toyNoise(vToy * vec3(5., 1.6, 5.) + 3.) * .65 + toyNoise(vToy * 13.) * .35;
diffuseColor.rgb *= 1. + (toyStroke - .5) * .42 * uPaint;`)
      .replace("#include <opaque_fragment>", `
float toyLum = dot(outgoingLight, vec3(.3, .55, .15));
float toyBand = smoothstep(.06, .34, toyLum);
outgoingLight = mix(outgoingLight * vec3(.86, .74, 1.22) + diffuseColor.rgb * vec3(.10, .055, .17), outgoingLight * vec3(1.05, 1.0, .95), toyBand);
float toyRim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.2);
outgoingLight += mix(vec3(.30, .55, .75), vec3(1., .62, .42), saturate(normal.x * .5 + .5)) * toyRim * uRim * (.35 + diffuseColor.rgb * .65);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "toy-1";
}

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
  dress(m, o.paint ?? 0.6, o.rim ?? 0.5);
  cache.set(key, m);
  return m;
}
/** A private copy, for a surface whose glow or colour is animated. The caller disposes it. */
export function toyOwn(color: ColorRepresentation, o: ToyOptions = {}): MeshStandardMaterial {
  const m = toy(color, o).clone();
  dress(m, o.paint ?? 0.6, o.rim ?? 0.5);
  return m;
}
export function disposeToys() {
  for (const m of cache.values()) m.dispose();
  cache.clear();
}

export type Part = { geo: BufferGeometry; color: ColorRepresentation; at?: Matrix4 };
/** Bakes many coloured pieces into one geometry, for one draw call with toy("#fff", { vertex: true }). */
export function mergeToy(parts: Part[]): BufferGeometry {
  const c = new Color();
  const ready = parts.map(({ geo, color, at }) => {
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
    return g;
  });
  const merged = mergeGeometries(ready, false);
  for (const g of ready) g.dispose();
  if (!merged) throw new Error("mergeToy: nothing to merge");
  return merged;
}
