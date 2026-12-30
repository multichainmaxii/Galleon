/** Special delivery: an owl swoops over the rooftops, drops a letter and leaves in a good mood. */
import { CubicBezierCurve3, Group, Mesh, Vector3, type PerspectiveCamera } from "three";
import type { Actor, Fx, Quality } from "./contracts";
import { mergeToy, toy } from "./toy";
import { letterParts, owlGeometry, owlSkin } from "./world/flock";

export function makeOwlflight(q: Quality, fx: Fx, camera: PerspectiveCamera): Actor & { send(target: Vector3): void; busy(): boolean } {
  const object = new Group(), skin = owlSkin("owl-post", false), bird = new Mesh(owlGeometry(q, false), skin), parts = letterParts(), note = new Mesh(mergeToy(parts), toy("#ffffff", { vertex: true, glow: "#5a3a20", glowPower: 0.5 }));
  parts.forEach((p) => p.geo.dispose());
  const curve = new CubicBezierCurve3(new Vector3(), new Vector3(), new Vector3(), new Vector3()), pos = new Vector3(), next = new Vector3(), aim = new Vector3(), dir = new Vector3(), side = new Vector3();
  const queue: Vector3[] = []; let u = 2, dropped = true, fall = 0;
  object.add(bird, note); object.visible = false; bird.scale.setScalar(1.15);
  const begin = (to: Vector3) => {
    aim.copy(to); camera.getWorldDirection(dir); dir.y = 0; dir.normalize(); side.set(-dir.z, 0, dir.x);
    curve.v0.copy(aim).addScaledVector(dir, 26).addScaledVector(side, -9).setY(13); curve.v1.copy(aim).addScaledVector(dir, 13).addScaledVector(side, 7).setY(8);
    curve.v2.copy(aim).addScaledVector(dir, 4).addScaledVector(side, 3).setY(aim.y + 3); curve.v3.copy(aim).setY(aim.y + 1.05);
    u = 0; dropped = false; fall = 0; object.visible = note.visible = true;
  };
  return {
    object, busy: () => object.visible || queue.length > 0,
    send(to) { if (object.visible) { if (queue.length < 4) queue.push(to.clone()); } else begin(to); },
    update(dt, t) {
      if (!object.visible) { const n = queue.shift(); if (n) begin(n); return; }
      u += dt / 3;
      if (u < 1) { const e = 1 - (1 - u) * (1 - u) * (1 - u * 0.4); curve.getPoint(Math.min(1, e), pos); curve.getPoint(Math.min(1, e + 0.02), next); }
      else if (u < 1.35) { pos.copy(curve.v3); pos.y += Math.sin(t * 7) * 0.05; next.copy(pos).addScaledVector(dir, -1); if (!dropped) { dropped = true; } }
      else { const k = (u - 1.35) / 0.9; pos.copy(curve.v3).addScaledVector(dir, k * k * 9).addScaledVector(side, -k * k * 14); pos.y += k * k * 13 + k; next.copy(pos).addScaledVector(dir, 1).addScaledVector(side, -2); next.y += 1; if (k > 1) { object.visible = false; } }
      bird.position.copy(pos); bird.lookAt(next);
      if (!dropped) { note.position.set(pos.x, pos.y - 0.62, pos.z); note.rotation.set(0.1, bird.rotation.y, Math.sin(t * 6) * 0.1); }
      else if (note.visible) {
        fall += dt; note.position.y = curve.v3.y - 0.62 - fall * 0.55; note.position.x = curve.v3.x + Math.sin(fall * 4) * 0.14; note.rotation.y += dt * 2.5;
        if (fall > 0.95) { note.visible = false; fx.sparkle(note.position, "#ffd166", 26); }
      }
    },
    dispose() { bird.geometry.dispose(); note.geometry.dispose(); skin.dispose(); },
  };
}
