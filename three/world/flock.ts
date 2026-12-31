import { BoxGeometry, BufferAttribute, DynamicDrawUsage, Euler, ExtrudeGeometry, InstancedMesh, Matrix4, Quaternion, Shape, Vector3, type BufferGeometry, type MeshStandardMaterial } from "three";
import type { Actor, Quality } from "../contracts";
import { streetAt } from "../path";
import { mergeToy, type Part } from "../toy";
import { ball, lathe, living, M } from "./kit";

const DARK = "#3a2c21", MID = "#6b543d", PALE = "#b9a382", WARM = "#8a6a49";
/** One flight feather along +x: a thin tapering vane, barred by its own segments. */
function feather(out: Part[], at: Matrix4, length: number, width: number, bars: number) {
  for (let i = 0; i < bars; i++) {
    const u0 = i / bars, u1 = (i + 1) / bars, w = (u: number) => width * (0.55 + 0.45 * Math.min(1, u * 4)) * Math.sqrt(Math.max(0.03, 1 - Math.pow(u, 5))), g = new BoxGeometry(1, 0.008, 1), p = g.attributes.position as BufferAttribute;
    for (let k = 0; k < p.count; k++) { const u = p.getX(k) < 0 ? u0 : u1; p.setXYZ(k, u * length, p.getY(k) - u * u * length * 0.05, p.getZ(k) * w(u) - u * u * length * 0.1); }
    g.computeVertexNormals(); out.push({ geo: g, color: i % 2 ? MID : i === bars - 1 ? DARK : WARM, mat: "plain", at });
  }
}
/** A tawny owl in flight, facing +z, about 0.9 long and 2.6 across. The shader beats anything past the shoulders. */
export function owlGeometry(q: Quality, letter = true): BufferGeometry {
  const seg = [7, 11, 16][q], bars = [2, 4, 6][q], parts: Part[] = [], n = [5, 8, 10][q], P = Math.PI;
  // body: a long teardrop, pale and streaked beneath
  const lump = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, rx = 0) => parts.push({ geo: ball(1, seg, Math.max(5, seg - 3)), color, mat: "plain", at: M(x, y, z, rx, 0, 0, sx, sy, sz) });
  lump(0, 0.02, -0.02, 0.185, 0.17, 0.4, WARM, 0.06); lump(0, -0.035, 0.03, 0.172, 0.15, 0.34, PALE, 0.04); lump(0, 0.095, 0.31, 0.196, 0.182, 0.155, WARM); lump(0, 0.06, 0.2, 0.185, 0.165, 0.2, MID); lump(0, 0.02, -0.3, 0.12, 0.09, 0.24, MID, -0.06);
  if (q) for (let i = 0; i < 26; i++) { const a = (((i * 7) % 11) / 10 - 0.5) * 2.1, z = 0.26 - (i / 26) * 0.52, k = Math.sqrt(1 - Math.min(0.9, (z / 0.42) ** 2)); parts.push({ geo: ball(1, 5, 4), color: DARK, mat: "plain", at: M(Math.sin(a) * 0.17 * k, -0.035 - Math.cos(a) * 0.148 * k, z, 0, 0, 0, 0.012, 0.012, 0.045) }); }
  // the face: two shallow pale discs with dark rims, small deep eyes, a hooked bill between
  for (const s of [-1, 1]) {
    const at = M(s * 0.08, 0.098, 0.448, 0.04, s * 0.34, 0); parts.push({ geo: lathe([[0.108, -0.04], [0.104, 0.006], [0.094, 0.013], [0.066, 0.004], [0.03, -0.002], [0, 0]], seg + 5).rotateX(P / 2), color: "#a08c6c", mat: "plain", at }, { geo: lathe([[0.115, -0.04], [0.111, 0.011], [0.103, 0.0125]], seg + 5).rotateX(P / 2), color: "#4a382a", mat: "plain", at });
    parts.push({ geo: ball(0.03, 11, 8), color: "#0c0a08", mat: "glaze", at: M(s * 0.07, 0.112, 0.446) }); parts.push({ geo: lathe([[0.046, -0.006], [0.038, 0.004], [0.026, 0.002]], 12).rotateX(P / 2), color: "#5b4632", mat: "plain", at: M(s * 0.073, 0.112, 0.456, 0.04, s * 0.34, 0) });
    // legs drawn up, feathered, with dark claws
    lump(s * 0.075, -0.17, -0.06, 0.042, 0.07, 0.075, PALE, 0.5); for (let c = -1; c <= 1; c++) parts.push({ geo: lathe([[0.012, 0], [0.01, 0.03], [0, 0.065]], 5), color: "#1b1815", mat: "glaze", at: M(s * 0.075 + c * 0.022, -0.225, -0.02, 2.5, 0, c * 0.2) });
  }
  parts.push({ geo: lathe([[0.024, 0], [0.02, 0.035], [0.008, 0.07], [0, 0.085]], 6), color: "#a08a55", mat: "glaze", at: M(0, 0.085, 0.482, 2.55, 0, 0) });
  // a pale V between the brows, and rows of overlapping feathers down the crown and back
  for (const s of [-1, 1]) parts.push({ geo: ball(1, 7, 5), color: "#cbb896", mat: "plain", at: M(s * 0.03, 0.165, 0.45, 0.2, 0, -s * 0.5, 0.011, 0.05, 0.016) });
  if (q) for (let row = 0; row < 11; row++) for (let i = 0; i < 9; i++) { const z = 0.36 - row * 0.062, a = (i - 4 + (row % 2) * 0.5) * 0.3, head = z > 0.2, R = head ? 0.178 : 0.172 * Math.sqrt(Math.max(0.1, 1 - ((z + 0.02) / 0.42) ** 2)), y = head ? 0.095 : 0.024; parts.push({ geo: ball(1, 5, 3), color: (row * 5 + i * 3) % 7 < 3 ? DARK : (row + i) % 2 ? MID : WARM, mat: "plain", at: M(Math.sin(a) * R * 1.04, y + Math.cos(a) * R * 0.97, z, -0.12, 0, -a, 0.034, 0.009, 0.05) }); }
  // tail fan
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.11; feather(parts, M(Math.sin(a) * 0.08, 0.015 - Math.abs(i - 3) * 0.004, -0.36, 0, P / 2 + a, 0), 0.34, 0.075, bars); }
  // wings: broad and round, ten long primaries fanned from the wrist, then secondaries, under rows of coverts
  const right: Part[] = [];
  for (let i = 0; i < n; i++) { const u = i / (n - 1), a = 0.12 + u * 1.32; feather(right, M(0.62 - u * 0.05, 0.07 - i * 0.0035, 0.1 - u * 0.05, 0, a, 0), 0.68 - Math.abs(u - 0.25) * 0.2, 0.125 * (10 / n) * 0.9, bars); }
  for (let i = 0; i < n; i++) { const u = i / (n - 1); feather(right, M(0.58 - u * 0.45, 0.05 - i * 0.002, 0.04, 0, 1.46 + u * 0.12, 0), 0.4, 0.1 * (10 / n), bars); }
  for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) { const u = i / (n - 1); feather(right, M(0.86 - u * 0.74, 0.082 - row * 0.012, 0.13 - row * 0.05 - Math.max(0, 0.2 - u) * 0.28, 0, 1.2 + u * 0.3, 0), 0.2 + row * 0.07, 0.12 * (10 / n), Math.max(1, bars - 3)); }
  right.push({ geo: ball(1, seg, 6), color: WARM, mat: "plain", at: M(0.38, 0.065, 0.13, 0, 0, 0, 0.32, 0.034, 0.062) }, { geo: ball(1, seg, 6), color: MID, mat: "plain", at: M(0.74, 0.068, 0.1, 0, 0.3, 0, 0.2, 0.022, 0.045) });
  const flip = M(0, 0, 0, 0, 0, 0, -1, 1, 1), left = right.map((p) => { const geo = p.geo.clone(); geo.applyMatrix4(p.at ?? M()); geo.applyMatrix4(flip); const ix = geo.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 2)); ix.setX(i + 2, a); } return { geo, color: p.color, mat: p.mat } as Part; });
  parts.push(...right, ...left);
  if (letter) for (const p of letterParts()) parts.push({ ...p, at: M(0, -0.31, -0.02, -0.15, 0.2, 0.05, 0.5).multiply(p.at ?? M()) });
  const g = mergeToy(parts); new Set(parts.map((p) => p.geo)).forEach((x) => x.dispose());
  return g;
}
/** A folded parchment letter with a pressed wax seal. */
export function letterParts(): Part[] {
  const f = new Shape(); f.moveTo(-0.325, 0.215); f.lineTo(0, -0.05); f.lineTo(0.325, 0.215);
  const o = { bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 1, steps: 1 }, press = (r: number, h: number) => lathe([[r, 0], [r * 0.95, h * 1.2], [r * 0.7, h * 1.5], [r * 0.62, h], [0, h]], 13).rotateX(Math.PI / 2);
  return [{ geo: new BoxGeometry(0.66, 0.44, 0.022), color: "#cdbb95", mat: "paper" }, { geo: new ExtrudeGeometry(f, { ...o, depth: 0.006 }), color: "#bba77f", mat: "paper", at: M(0, 0, 0.013) }, { geo: new BoxGeometry(0.665, 0.012, 0.03), color: "#6b5236", mat: "cloth", at: M(0, 0.09, 0) }, { geo: press(0.075, 0.018), color: "#5a2a26", mat: "glaze", at: M(0.005, -0.035, 0.022) }];
}
/** Down-strokes are quick and flat; on the way up the wrist folds. Between bouts the owl glides with its tips raised. */
export const owlSkin = (key: string, instanced: boolean): MeshStandardMaterial => living("#ffffff", { vertex: true, rim: 0.35, wetness: 0 }, key,
  `{ float reach = abs(position.x) - .13; if (reach > 0. && position.y > -.12 && position.z < .24) { float sd = sign(position.x), id = ${instanced ? "instanceMatrix[3].y * 2.7" : "0."}; float ph = uTime * 10.5 + id; ph += .45 * sin(ph);
    float work = ${instanced ? "smoothstep(-.35, .3, sin(uTime * .55 + id * 1.9))" : "1."}; float a = mix(.10 + .03 * sin(uTime * 1.7 + id), .12 + .66 * sin(ph), work); float b = mix(.06, .58 * sin(ph - 1.15) - .14, work);
    float arm = min(reach, .46), hand = max(0., reach - .46); float up = max(0., cos(ph)) * work; vec2 w = arm * vec2(cos(a), sin(a)) + hand * vec2(cos(a + b), sin(a + b)) * (1. - up * .20);
    transformed.x = sd * (.13 + w.x); transformed.y = position.y + w.y; transformed.z -= hand * (.10 + up * .42); } else if (abs(position.x) < .2) transformed.y -= .025 * sin(uTime * 10.5${instanced ? " + instanceMatrix[3].y * 2.7" : ""}); }`);

export function makeFlock(q: Quality): Actor {
  const n = [2, 3, 5][q], skin = owlSkin("owls", true), object = new InstancedMesh(owlGeometry(0), skin, n), m = new Matrix4(), p = new Vector3(), k = new Vector3(), e = new Euler(), h = new Quaternion();
  object.instanceMatrix.setUsage(DynamicDrawUsage); object.frustumCulled = false;
  return {
    object,
    update(_dt, t) {
      for (let i = 0; i < n; i++) {
        // long ovals up and down the lane at chimney height, banking into each turn
        const way = i % 2 ? -1 : 1, a = t * (0.17 + (i % 3) * 0.03) * way + i * 2.1, mid = 10 + i * (72 / n), s = mid + Math.sin(a) * 15, c = streetAt(s), dx = -Math.sin(a) * 4.5 * way, dz = -Math.cos(a) * 15 * way;
        p.set(c.x + Math.cos(a) * 4.5, 7.6 + i * 0.83, c.z);
        e.set(-0.04, Math.atan2(dx, dz), Math.sin(a) * 0.42 * way, "YXZ");
        object.setMatrixAt(i, m.compose(p, h.setFromEuler(e), k.setScalar(0.74 + (i % 3) * 0.08)));
      }
      object.instanceMatrix.needsUpdate = true;
    },
    dispose() { object.geometry.dispose(); skin.dispose(); object.dispose(); },
  };
}
