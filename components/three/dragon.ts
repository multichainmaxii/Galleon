/** The vault's dragon: small, round, fast asleep on the gold, and not to be poked more than twice. */
import * as THREE from "three";
import { ball, blinker, clay, cone, eye, fuse, group, label, lerp, live, metal, part, rand, Spring } from "./kit";
import type { Motes } from "./particles";

export type Dragon = ReturnType<typeof makeDragon>;

export function makeDragon(motes?: { smoke: Motes; sparks: Motes }) {
  const root = new THREE.Group();
  const hide = clay("#ff6a4a", { rough: 0.5, rim: 0.45, rimColour: "#ffd9b8" });
  const hideDark = clay("#e0452f", { rough: 0.5 });
  const belly = clay("#ffe2a8", { rough: 0.6 });
  const horn = metal("#ffc531", 0.3);
  const dark = clay("#2a1245", { rough: 0.4 });
  const wing = clay("#ff9a5c", { rough: 0.6, side: THREE.DoubleSide });

  // Curled body, lying down.
  const body = group(root, [0, 0.62, 0]);
  part(body, ball(32), hide, [0, 0, 0], [0.95, 0.68, 0.78]);
  part(body, ball(24), belly, [0.08, -0.14, 0.3], [0.7, 0.46, 0.56]);
  for (let i = 0; i < 6; i++) {
    const a = -0.9 + i * 0.36;
    part(body, cone(8), horn, [Math.sin(a) * 0.9 * -1 * 0.2 - 0.05 + i * -0.02, Math.cos(a * 0.6) * 0.66 + 0.02, -0.28 - Math.abs(a) * 0.12], [0.09, 0.22, 0.06], [-0.5 - a * 0.1, 0, a * 0.5]);
  }

  // Stubby legs tucked in, with cream claws.
  for (const [x, z] of [
    [0.55, 0.52],
    [-0.5, 0.56],
    [0.62, -0.3],
    [-0.62, -0.25],
  ] as const) {
    part(root, ball(16), hide, [x, 0.2, z], [0.24, 0.2, 0.3]);
    for (let c = -1; c <= 1; c++) part(root, cone(8), belly, [x + c * 0.09, 0.09, z + 0.27], [0.045, 0.14, 0.045], [1.5, 0, 0]);
  }

  // Tail: a chain of balls curling round the front, ending in a spade.
  const tail: THREE.Mesh[] = [];
  const tailRoot = group(root, [-0.8, 0.36, -0.1]);
  for (let i = 0; i < 16; i++) tail.push(part(tailRoot, ball(14), hide, [0, 0, 0], lerp(0.3, 0.075, i / 15)));
  const spade = part(tailRoot, cone(4), hideDark, [0, 0, 0], [0.19, 0.3, 0.06]);

  // Wings, folded.
  const wings = [-1, 1].map((side) => {
    const pivot = group(body, [side * 0.32, 0.48, -0.2]);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.35, 0.75, 0.95, 0.62);
    shape.quadraticCurveTo(0.78, 0.38, 0.86, 0.2);
    shape.quadraticCurveTo(0.62, 0.22, 0.56, 0.02);
    shape.quadraticCurveTo(0.36, 0.1, 0.26, -0.1);
    shape.quadraticCurveTo(0.12, 0, 0, 0);
    const m = part(pivot, new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), wing, [0, 0, 0], [side * 0.95, 0.95, 0.95]);
    m.rotation.y = side * 0.3;
    return pivot;
  });

  // Head, resting on the front paws: big, with a round snout, so the face reads from across the hall.
  const neck = group(root, [0.42, 0.56, 0.5]);
  const head = group(neck, [0.14, 0, 0.42]);
  head.scale.setScalar(1.22);
  part(head, ball(28), hide, [0, 0, 0], [0.46, 0.4, 0.42]);
  part(head, ball(20), hide, [0, -0.1, 0.34], [0.36, 0.26, 0.34]);
  part(head, ball(16), belly, [0, -0.21, 0.32], [0.31, 0.13, 0.3]);
  const nostrils = [-1, 1].map((side) => part(head, ball(8), dark, [side * 0.11, -0.02, 0.655], [0.04, 0.032, 0.03]));
  for (const side of [-1, 1]) {
    part(head, cone(12), horn, [side * 0.24, 0.42, -0.08], [0.09, 0.4, 0.09], [-0.4, 0, side * -0.45]);
    part(head, cone(8), hideDark, [side * 0.44, 0.02, 0.0], [0.08, 0.24, 0.05], [0, 0, side * -1.35]);
    part(head, ball(10), clay("#ff9fc4", { rough: 0.7, opacity: 0.7 }), [side * 0.33, -0.08, 0.3], [0.09, 0.055, 0.05]);
  }
  const eyes = [-1, 1].map((side) => eye(head, 0.135, [side * 0.21, 0.13, 0.3], "#ffc531", hide));
  // Sleeping lashes: dark arcs that show while the lids are down.
  const lashes = [-1, 1].map((side) => part(head, new THREE.TorusGeometry(0.1, 0.017, 6, 14, Math.PI), dark, [side * 0.21, 0.1, 0.425], 1, [0.2, side * 0.3, Math.PI]));
  const smile = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.28, -0.13, 0.46), new THREE.Vector3(-0.1, -0.175, 0.64), new THREE.Vector3(0.1, -0.175, 0.64), new THREE.Vector3(0.28, -0.13, 0.46)]);
  part(head, new THREE.TubeGeometry(smile, 16, 0.017, 6), dark);

  // Snores, drifting up.
  const snores = [0, 1, 2].map((i) => {
    const z = label("z", "#fff3d6", 150);
    z.scale.set((0.34 + i * 0.12) * 2, 0.34 + i * 0.12, 1);
    root.add(z);
    return z;
  });

  live(...tail, spade, ...nostrils, ...lashes);
  fuse(root);

  const blink = blinker();
  const lift = new Spring(0, 90, 11);
  const flap = new Spring(0, 120, 9);
  let awake = 0;
  let pokes = 0;
  let puff = 0;
  let flame = 0;
  const nose = new THREE.Vector3();

  return {
    root,
    head,
    /** Wake him: he lifts his head, opens an eye, and if poked again, sneezes fire. */
    poke() {
      pokes = awake > 0 ? pokes + 1 : 1;
      awake = 3.2;
      flap.kick(5);
      if (pokes >= 2) flame = 0.7;
      return pokes;
    },
    get awake() {
      return awake > 0;
    },
    update(dt: number, t: number) {
      awake = Math.max(0, awake - dt);
      if (awake <= 0) pokes = 0;
      const up = awake > 0 ? 1 : 0;
      lift.to = up;
      lift.step(dt);
      flap.step(dt);

      const breath = Math.sin(t * (up ? 3.2 : 1.5));
      body.scale.set(1 + breath * 0.015, 1 + breath * 0.045, 1 + breath * 0.015);
      neck.rotation.x = -lift.at * 0.55;
      neck.position.y = 0.56 + lift.at * 0.36 + breath * 0.012;
      head.rotation.z = Math.sin(t * 0.8) * 0.03 + lift.at * Math.sin(t * 5) * 0.03;
      head.rotation.y = lift.at * -0.35;

      // Asleep the lids are down; awake one eye opens fully and the other only half.
      const shut = blink(dt);
      const open = Math.min(1, Math.max(0, lift.at));
      eyes[0].shut(Math.max(shut, 1 - open * 0.6));
      eyes[1].shut(Math.max(shut, 1 - open));
      eyes[0].look(-0.5, 0.2);
      eyes[1].look(-0.5, 0.2);
      for (const lash of lashes) lash.visible = open < 0.3;

      wings[0].rotation.z = 0.5 + flap.at * 0.5 + breath * 0.03;
      wings[1].rotation.z = -0.5 - flap.at * 0.5 - breath * 0.03;

      for (let i = 0; i < tail.length; i++) {
        const k = i / (tail.length - 1);
        const a = k * 2.7 + Math.sin(t * 1.6 + k * 3) * 0.07 * (1 + up * 2);
        tail[i].position.set(-0.25 + Math.sin(a) * 1.3 * k + k * 0.2, -0.16 + Math.sin(k * Math.PI) * 0.05, 0.3 + (1 - Math.cos(a)) * 0.62);
      }
      const tip = tail[tail.length - 1].position;
      const before = tail[tail.length - 2].position;
      spade.position.copy(tip).add(tip.clone().sub(before).normalize().multiplyScalar(0.16));
      spade.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(before).normalize());

      // Snoring: z's rise from his head while he sleeps; smoke curls from his nose.
      for (let i = 0; i < snores.length; i++) {
        const k = (t * 0.32 + i / snores.length) % 1;
        const z = snores[i];
        z.position.set(1.05 + k * 0.5 + Math.sin(k * 6 + i) * 0.08, 1.25 + k * 1.2, 0.9);
        z.material.opacity = up ? 0 : Math.sin(k * Math.PI) * 0.95;
        z.material.rotation = Math.sin(k * 5 + i) * 0.3;
      }
      if (motes && dt > 0) {
        nostrils[0].getWorldPosition(nose);
        puff -= dt;
        if (puff <= 0) {
          puff = up ? 0.5 : 1.4;
          motes.smoke.add({ x: nose.x, y: nose.y, z: nose.z, vx: rand(0.1, 0.3), vy: rand(0.25, 0.5), vz: rand(0.1, 0.4), life: 1.6, size: 0.22, colour: "#ffffff", drag: 0.8, grow: 2.2 });
        }
        if (flame > 0) {
          flame -= dt;
          for (let i = 0; i < 5; i++)
            motes.sparks.add({ x: nose.x, y: nose.y - 0.05, z: nose.z + 0.05, vx: rand(-0.7, 0.7), vy: rand(-0.1, 0.9), vz: rand(2.2, 4.4), life: rand(0.3, 0.6), size: rand(0.25, 0.5), colour: Math.random() < 0.5 ? "#ffb02e" : "#ff5a2e", drag: 2.2, gravity: 1.5 });
        }
      }
    },
  };
}
