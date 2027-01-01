/** Special delivery: the post owl comes down out of the dusk, brakes, drops a sealed letter and is gone over the roofs. */
import { CubicBezierCurve3, CylinderGeometry, Group, Mesh, Shape, ShapeGeometry, Vector3, type PerspectiveCamera } from "three";
import type { Actor, Fx, Quality } from "./contracts";
import { owlOnTheWing } from "./props/pets/owl";
import { sheet } from "./props/kin";
import { smooth } from "./props/shapes";
import { mergeToy, toy, type Part } from "./toy";
import { M } from "./world/kit";

/** Folded parchment with a wax seal, a hand and a half across. */
function letter() {
  const flap = new Shape(); flap.moveTo(-0.098, 0.064); flap.lineTo(0, -0.012); flap.lineTo(0.098, 0.064);
  const fold = new Shape(); fold.moveTo(-0.098, -0.066); fold.lineTo(0, 0.022); fold.lineTo(0.098, -0.066);
  const leaf = (z: number) => sheet(8, 5, (u, v) => [u * 0.1, (v - 0.5) * 0.134, z + Math.cos(u * 2.2) * 0.004 + Math.sin(v * 4) * 0.0015]), parts: Part[] = [
    { geo: leaf(0), color: "#c2ae86", mat: "paper" }, { geo: leaf(-0.004), color: "#ad986f", mat: "paper" }, { geo: new ShapeGeometry(fold), color: "#b9a57c", mat: "paper", at: M(0, 0, 0.0055) }, { geo: new ShapeGeometry(flap), color: "#cbb991", mat: "paper", at: M(0, 0, 0.0075, -0.03) },
    { geo: new CylinderGeometry(0.0165, 0.0185, 0.005, 14), color: "#5a2422", mat: "leather", at: M(0, -0.008, 0.009, Math.PI / 2) }, { geo: new CylinderGeometry(0.0105, 0.0105, 0.0055, 12), color: "#6d2e2a", mat: "leather", at: M(0, -0.008, 0.0095, Math.PI / 2) },
  ];
  const g = mergeToy(parts); for (const p of parts) p.geo.dispose(); return g;
}

export function makeOwlflight(q: Quality, fx: Fx, camera: PerspectiveCamera): Actor & { /** `near` keeps the whole flight between the camera and a shop front, where walls cannot hide it. */ send(target: Vector3, near?: boolean): void; busy(): boolean } {
  const object = new Group(), owl = owlOnTheWing(q), bird = owl.rig.object, note = new Mesh(letter(), toy("#ffffff", { vertex: true, side: 2, wetness: 0.1 }));
  const curve = new CubicBezierCurve3(new Vector3(), new Vector3(), new Vector3(), new Vector3()), pos = new Vector3(), next = new Vector3(), was = new Vector3(), aim = new Vector3(), dir = new Vector3(), side = new Vector3(), grip = new Vector3();
  const queue: { to: Vector3; near: boolean }[] = []; let u = 2, dropped = true, fall = 0, close = false, bank = 0, yaw = 0, big = 1.5;
  object.add(bird, note); object.visible = false;
  const begin = (to: Vector3, near: boolean) => {
    close = near; big = near ? 0.95 : 1.5; bird.scale.setScalar(big); note.scale.setScalar(big); aim.copy(to); camera.getWorldDirection(dir); dir.y = 0; dir.normalize(); side.set(-dir.z, 0, dir.x);
    curve.v0.copy(aim).addScaledVector(dir, 26).addScaledVector(side, -9).setY(13); curve.v1.copy(aim).addScaledVector(dir, 13).addScaledVector(side, 7).setY(7);
    curve.v2.copy(aim).addScaledVector(dir, 4.5).addScaledVector(side, 3).setY(aim.y + 1.2); curve.v3.copy(aim).setY(aim.y + 0.85);
    if (near) {
      curve.v0.copy(aim).addScaledVector(dir, -1).addScaledVector(side, -6).setY(aim.y + 2.2); curve.v1.copy(aim).addScaledVector(dir, -1.6).addScaledVector(side, -2.6).setY(aim.y + 0.7);
      curve.v2.copy(aim).addScaledVector(dir, -1.4).addScaledVector(side, 0.4).setY(aim.y - 0.35); curve.v3.copy(aim).addScaledVector(dir, -0.5).addScaledVector(side, 0.98).setY(aim.y - 0.42);
    }
    u = 0; dropped = false; fall = 0; bank = 0; was.copy(curve.v0); curve.getPoint(0.02, next); yaw = Math.atan2(next.x - was.x, next.z - was.z); object.visible = note.visible = true;
  };
  return {
    object, busy: () => object.visible || queue.length > 0,
    send(to, near = false) { if (object.visible) { if (queue.length < 4) queue.push({ to: to.clone(), near }); } else begin(to, near); },
    update(dt, t) {
      if (!object.visible) { const n = queue.shift(); if (n) begin(n.to, n.near); return; }
      u += dt / (close ? 2.2 : 3);
      const hold = close ? 2.1 : 1.35; let brake = 0, glide = 0, rise = 0;
      if (u < 1) { const e = 1 - (1 - u) * (1 - u) * (1 - u * 0.4); curve.getPoint(Math.min(1, e), pos); curve.getPoint(Math.min(1, e + 0.02), next); brake = smooth(0.62, 0.98, u); glide = smooth(0.1, 0.25, u) * smooth(0.72, 0.55, u) * 0.95; }
      else if (u < hold) { pos.copy(curve.v3); pos.y += Math.sin(t * 9.5) * 0.025 * big; next.copy(pos).addScaledVector(dir, -1); brake = 1; dropped = true; }
      else { const k = (u - hold) / 0.9; pos.copy(curve.v3).addScaledVector(dir, close ? -k : k * k * 9).addScaledVector(side, k * k * (close ? 7 : -14)); pos.y += close ? k * k * 2 : k * k * 11 + k; next.copy(pos).addScaledVector(dir, close ? 0.3 : 1).addScaledVector(side, close ? 2 : -2); brake = smooth(0.35, 0, k); rise = smooth(0, 0.4, k); if (k > 1) object.visible = false; }
      const dx = next.x - pos.x, dz = next.z - pos.z, want = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : yaw, turn = Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw));
      yaw += turn * Math.min(1, dt * 7); bank += (Math.max(-0.75, Math.min(0.75, -turn * 1.6)) - bank) * Math.min(1, dt * 5);
      const climb = dt > 0 ? (pos.y - was.y) / Math.max(0.02, pos.distanceTo(was)) : 0; was.copy(pos);
      bird.position.copy(pos); bird.rotation.set(-Math.max(-0.7, Math.min(0.7, climb * 0.7)) * (1 - brake) - brake * 0.85 - rise * 0.15, yaw, 0, "YXZ"); owl.fly(t, glide, bank);
      grip.set(0, -0.115, 0.0).applyEuler(bird.rotation).multiplyScalar(big);
      if (!dropped) { note.position.copy(pos).add(grip); note.rotation.set(0.25 + Math.sin(t * 7) * 0.08, yaw, Math.sin(t * 5.3) * 0.14, "YXZ"); }
      else if (note.visible) {
        // Paper falls the way paper falls: from side to side, and in no hurry.
        fall += dt; note.position.copy(curve.v3).add(grip); note.position.y -= (fall * 0.34 + fall * fall * 0.18) * big; note.position.addScaledVector(side, Math.sin(fall * 5) * 0.075 * big); note.rotation.set(-0.5 + Math.cos(fall * 5) * 0.45, yaw + fall * 0.5, Math.cos(fall * 5) * 0.5, "YXZ");
        if (fall > 0.95) { note.visible = false; fx.sparkle(note.position, "#e0a85a", 22); }
      }
    },
    dispose() { owl.rig.dispose(); note.geometry.dispose(); object.removeFromParent(); },
  };
}
