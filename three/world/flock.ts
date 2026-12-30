import { DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, Shape, ExtrudeGeometry, Vector3, type BufferGeometry, type MeshStandardMaterial } from "three";
import type { Actor, Quality } from "../contracts";
import { streetAt } from "../path";
import { mergeToy, PALETTE, type Part } from "../toy";
import { ball, lathe, living, M } from "./kit";

/** A plump post owl, facing +z, wings spread, letter in its feet. The shader flaps anything past the shoulders. */
export function owlGeometry(q: Quality, letter = true): BufferGeometry {
  const seg = q === 0 ? 8 : 12, wing = new Shape();
  wing.moveTo(0, 0.2); wing.bezierCurveTo(0.35, 0.34, 0.75, 0.3, 1.12, 0.02); wing.lineTo(0.92, -0.04); wing.lineTo(0.95, -0.2); wing.lineTo(0.7, -0.17); wing.lineTo(0.68, -0.34); wing.lineTo(0.42, -0.25); wing.lineTo(0.36, -0.38); wing.quadraticCurveTo(0.12, -0.32, 0, -0.2);
  const w = new ExtrudeGeometry(wing, { depth: 0.03, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 4, steps: 1 }).rotateX(Math.PI / 2);
  const parts: Part[] = [
    { geo: ball(0.4, seg, seg - 3), color: "#b87a52", at: M(0, 0, -0.05, 0.25, 0, 0, 0.95, 0.9, 1.25) }, { geo: ball(0.33, seg, seg - 3), color: "#ffe6c4", at: M(0, -0.1, 0.1, 0, 0, 0, 0.9, 0.85, 1.05) },
    { geo: ball(0.35, seg, seg - 3), color: "#c98a5c", at: M(0, 0.2, 0.36, 0, 0, 0, 1.08, 0.94, 0.95) }, { geo: lathe([[0, 0], [0.09, 0.02], [0, 0.16]], 5), color: "#ff9a3c", at: M(0, 0.14, 0.68, Math.PI / 2 + 0.5) },
    { geo: w, color: "#9a5f86", at: M(0.24, 0.12, 0.08) }, { geo: w, color: "#9a5f86", at: M(-0.24, 0.12, 0.05, 0, 0, Math.PI) },
    { geo: ball(0.24, 7, 5), color: "#9a5f86", at: M(0, 0.02, -0.62, 0.1, 0, 0, 0.8, 0.22, 1.2) },
  ];
  for (const s of [-1, 1]) parts.push(
    { geo: ball(0.17, seg, 7), color: "#fff0d2", at: M(s * 0.14, 0.24, 0.58, 0, s * 0.3, 0, 1, 1, 0.55) }, { geo: ball(0.085, 8, 6), color: PALETTE.ink, at: M(s * 0.13, 0.24, 0.67, 0, 0, 0, 1, 1.1, 0.6) },
    { geo: ball(0.028, 5, 4), color: "#ffffff", at: M(s * 0.13 + 0.03, 0.28, 0.715) }, { geo: lathe([[0.1, 0], [0.06, 0.12], [0, 0.24]], 6), color: "#9a5f3e", at: M(s * 0.2, 0.42, 0.32, 0, 0, s * -0.5) }, { geo: ball(0.07, 6, 5), color: "#ff9a3c", at: M(s * 0.12, -0.38, 0.06) });
  if (letter) for (const p of letterParts()) parts.push({ ...p, at: M(0, -0.58, 0.06, -0.15, 0.2, 0.05).multiply(p.at ?? M()) });
  const g = mergeToy(parts); new Set(parts.map((p) => p.geo)).forEach((x) => x.dispose());
  return g;
}
export function letterParts(): Part[] {
  const e = new Shape(); e.moveTo(-0.34, -0.22); e.lineTo(0.34, -0.22); e.lineTo(0.34, 0.22); e.lineTo(-0.34, 0.22);
  const f = new Shape(); f.moveTo(-0.33, 0.21); f.lineTo(0, -0.05); f.lineTo(0.33, 0.21);
  const o = { bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 1, steps: 1 };
  return [{ geo: new ExtrudeGeometry(e, { ...o, depth: 0.04 }), color: "#fff3da" }, { geo: new ExtrudeGeometry(f, { ...o, depth: 0.02 }), color: "#f0c9a4", at: M(0, 0, 0.05) }, { geo: ball(0.085, 9, 6), color: "#e0375f", at: M(0, -0.03, 0.1, 0, 0, 0, 1, 1, 0.5) }];
}
export const owlSkin = (key: string, instanced: boolean): MeshStandardMaterial => living("#ffffff", { vertex: true, rim: 0.7 }, key,
  `float reach = max(0., abs(position.x) - .3); float beat = uTime * 9. + ${instanced ? "instanceMatrix[3].x * .3 + instanceMatrix[3].y" : "0."}; float glide = .55 + .45 * sin(beat * .13);
   if (position.y > -.12) { transformed.y += reach * (sin(beat) * .85 * glide + .15) - reach * reach * .25; transformed.x -= sign(position.x) * reach * reach * .25 * abs(sin(beat)); }`);

export function makeFlock(q: Quality): Actor {
  const n = [3, 5, 8][q], skin = owlSkin("owls", true), object = new InstancedMesh(owlGeometry(q === 2 ? 1 : 0), skin, n), m = new Matrix4(), p = new Vector3(), k = new Vector3(), e = new Euler(), h = new Quaternion();
  object.instanceMatrix.setUsage(DynamicDrawUsage); object.frustumCulled = false;
  return {
    object,
    update(_dt, t) {
      for (let i = 0; i < n; i++) {
        // long ovals up and down the lane, at chimney height
        const a = t * (0.16 + (i % 3) * 0.035) * (i % 2 ? -1 : 1) + i * 2.1, mid = 8 + i * (72 / n), s = mid + Math.sin(a) * 13, c = streetAt(s);
        const da = i % 2 ? -1 : 1, dx = -Math.sin(a) * 5 * da, dz = -Math.cos(a) * 13 * da;
        p.set(c.x + Math.cos(a) * 5, 7.2 + (i % 4) * 1.15 + Math.sin(t * 0.9 + i) * 0.5, c.z);
        e.set(0, Math.atan2(dx, dz), Math.sin(a) * 0.35 * da, "YXZ");
        object.setMatrixAt(i, m.compose(p, h.setFromEuler(e), k.setScalar(1.05 + (i % 3) * 0.12)));
      }
      object.instanceMatrix.needsUpdate = true;
    },
    dispose() { object.geometry.dispose(); skin.dispose(); object.dispose(); },
  };
}
