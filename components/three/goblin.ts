/** The goblin banker: mint-green, top-hatted and extremely pleased with himself. Built and rigged from primitives. */
import * as THREE from "three";
import { ball, blinker, C, clay, cone, damp, eye, fuse, group, Hopper, live, metal, part, ring, rod, tube } from "./kit";

export type Goblin = ReturnType<typeof makeGoblin>;

export function makeGoblin() {
  const root = new THREE.Group();
  const skin = clay("#4fd67f", { rough: 0.5, rim: 0.4, rimColour: "#d9ffe8" });
  const skinDark = clay("#2fb866", { rough: 0.5 });
  const coat = clay("#6a2fd6", { rough: 0.6, rim: 0.35, rimColour: "#c9b0ff" });
  const dark = clay("#2a1245", { rough: 0.45 });
  const cream = clay(C.cream, { rough: 0.6 });
  const gold = metal("#ffc531", 0.25);
  const green = clay(C.emerald, { rough: 0.4 });

  const hips = group(root, [0, 0.6, 0]);

  // Legs and curly-toed shoes.
  for (const side of [-1, 1]) {
    rod(root, dark, [side * 0.15, 0.6, 0], [side * 0.15, 0.16, 0], 0.085);
    part(root, ball(16), dark, [side * 0.16, 0.08, 0.1], [0.13, 0.09, 0.23]);
    part(root, cone(12), dark, [side * 0.16, 0.16, 0.33], [0.06, 0.16, 0.06], [-0.9, 0, 0]);
    part(root, ball(8), gold, [side * 0.16, 0.23, 0.37], 0.035);
  }

  // Torso: coat, shirt front, buttons and a bow tie.
  const torso = group(hips, [0, 0.22, 0]);
  part(torso, ball(24), coat, [0, 0, 0], [0.4, 0.44, 0.33]);
  part(torso, ball(20), cream, [0, 0.02, 0.2], [0.2, 0.32, 0.16]);
  for (let i = 0; i < 3; i++) part(torso, ball(10), gold, [0, 0.16 - i * 0.14, 0.355 - Math.abs(i - 1) * 0.012], 0.034);
  part(torso, ring(0.3), cream, [0, 0.38, 0.02], [0.2, 0.2, 0.2], [Math.PI / 2, 0, 0]);
  const tie = group(torso, [0, 0.34, 0.27]);
  part(tie, cone(12), green, [-0.09, 0, 0], [0.08, 0.16, 0.05], [0, 0, -Math.PI / 2]);
  part(tie, cone(12), green, [0.09, 0, 0], [0.08, 0.16, 0.05], [0, 0, Math.PI / 2]);
  part(tie, ball(10), green, [0, 0, 0.01], 0.045);

  // Arms: shoulder, elbow, hand.
  const arm = (side: number) => {
    const shoulder = group(torso, [side * 0.36, 0.24, 0]);
    rod(shoulder, coat, [0, 0, 0], [0, -0.26, 0], 0.085);
    const elbow = group(shoulder, [0, -0.28, 0]);
    rod(elbow, coat, [0, 0, 0], [0, -0.2, 0], 0.078);
    part(elbow, tube(14), cream, [0, -0.25, 0], [0.09, 0.05, 0.09]);
    const hand = group(elbow, [0, -0.34, 0]);
    part(hand, ball(14), skin, [0, 0, 0], [0.1, 0.11, 0.09]);
    for (let f = -1; f <= 1; f++) rod(hand, skin, [f * 0.055, -0.05, 0], [f * 0.075, -0.15, 0.01], 0.027);
    rod(hand, skin, [side * -0.07, 0, 0.02], [side * -0.13, -0.04, 0.05], 0.027);
    shoulder.rotation.z = side * 0.3;
    return { shoulder, elbow, hand };
  };
  const left = arm(-1);
  const right = arm(1);

  // Head: big, with ears that flick, a long nose and a grin.
  const neck = group(torso, [0, 0.42, 0]);
  const head = group(neck, [0, 0.42, 0.02]);
  part(head, ball(32), skin, [0, 0, 0], [0.56, 0.5, 0.5]);
  part(head, ball(20), skin, [0, -0.2, 0.1], [0.4, 0.28, 0.36]);
  const ears = [-1, 1].map((side) => {
    const ear = group(head, [side * 0.46, 0.02, -0.02]);
    part(ear, cone(16), skin, [side * 0.3, 0.1, 0], [0.17, 0.66, 0.07], [0, 0, side * -1.2]);
    part(ear, cone(12), clay("#ff9fc4", { rough: 0.6 }), [side * 0.26, 0.09, 0.035], [0.09, 0.42, 0.03], [0, 0, side * -1.2]);
    return ear;
  });
  part(head, ball(18), skinDark, [0, -0.06, 0.5], [0.105, 0.12, 0.27], [0.35, 0, 0]);
  const eyes = [-1, 1].map((side) => eye(head, 0.15, [side * 0.2, 0.1, 0.36], "#f59e0b", skin));
  const brows = [-1, 1].map((side) => {
    const brow = rod(head, dark, [side * 0.08, 0.255, 0.45], [side * 0.3, 0.31, 0.37], 0.032);
    return brow;
  });
  for (const side of [-1, 1]) part(head, ball(12), clay("#ff9fc4", { rough: 0.7, opacity: 0.75 }), [side * 0.33, -0.1, 0.36], [0.09, 0.06, 0.04]);
  // The grin is an arc; the mouth behind it opens when he talks.
  const smile = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.27, -0.1, 0.36), new THREE.Vector3(-0.14, -0.21, 0.45), new THREE.Vector3(0, -0.245, 0.48), new THREE.Vector3(0.14, -0.21, 0.45), new THREE.Vector3(0.27, -0.1, 0.36)]);
  const grin = part(head, new THREE.TubeGeometry(smile, 20, 0.024, 8), dark);
  const mouth = part(head, ball(14), clay("#3a0f3f", { rough: 0.5 }), [0, -0.25, 0.43], [0.15, 0.02, 0.07]);
  part(head, new THREE.BoxGeometry(0.07, 0.075, 0.03), cream, [0.1, -0.265, 0.455], 1, [0, 0.25, 0.12]);
  part(head, new THREE.BoxGeometry(0.06, 0.06, 0.03), cream, [-0.11, -0.262, 0.452], 1, [0, -0.25, -0.12]);

  // Top hat, worn at an angle, and a monocle.
  const hat = group(head, [0.08, 0.44, -0.04]);
  hat.rotation.set(-0.08, 0, -0.22);
  part(hat, tube(28), dark, [0, 0, 0], [0.42, 0.035, 0.42]);
  part(hat, tube(28), dark, [0, 0.24, 0], [0.28, 0.46, 0.28]);
  part(hat, tube(28), gold, [0, 0.07, 0], [0.288, 0.09, 0.288]);
  part(head, ring(0.1), gold, [0.2, 0.1, 0.49], 0.17);

  live(grin, mouth, ...brows);
  fuse(root);

  const blink = blinker();
  const hop = new Hopper();
  let waving = 0;
  let talking = 0;
  let cheering = 0;
  const gaze = { x: 0, y: 0 };
  const want = { x: 0, y: 0 };

  return {
    root,
    head,
    /** Point his eyes and head somewhere, -1 to 1 each way. */
    look(x: number, y: number) {
      want.x = x;
      want.y = y;
    },
    wave(seconds = 2.4) {
      waving = seconds;
    },
    talk(seconds = 1.6) {
      talking = seconds;
    },
    hop(power?: number) {
      hop.hop(power);
    },
    cheer(seconds = 1.4) {
      cheering = seconds;
      hop.hop(4.6);
    },
    update(dt: number, t: number) {
      hop.step(dt);
      hop.apply(root);
      root.position.y = hop.y;

      gaze.x = damp(gaze.x, want.x, 6, dt || 1);
      gaze.y = damp(gaze.y, want.y, 6, dt || 1);
      head.rotation.set(-gaze.y * 0.28 + Math.sin(t * 1.3) * 0.03, gaze.x * 0.5, Math.sin(t * 0.9) * 0.05);
      const shut = blink(dt);
      for (const e of eyes) {
        e.look(gaze.x * 0.7, gaze.y * 0.7);
        e.shut(Math.max(shut, cheering > 0 ? 0.55 : 0));
      }
      ears[0].rotation.z = Math.sin(t * 2.1) * 0.06 + (waving > 0 ? Math.sin(t * 14) * 0.08 : 0);
      ears[1].rotation.z = -Math.sin(t * 2.1 + 1) * 0.06 - (waving > 0 ? Math.sin(t * 14) * 0.08 : 0);
      brows[0].position.y = brows[1].position.y = 0.2825 + (cheering > 0 || waving > 0 ? 0.04 : 0);
      torso.scale.y = 1 + Math.sin(t * 2.2) * 0.02;
      torso.rotation.z = Math.sin(t * 1.1) * 0.03;

      waving = Math.max(0, waving - dt);
      talking = Math.max(0, talking - dt);
      cheering = Math.max(0, cheering - dt);
      const up = waving > 0 ? 1 : 0;
      right.shoulder.rotation.z = damp(right.shoulder.rotation.z, cheering > 0 ? 2.7 : up ? 2.5 : 0.3, 10, dt || 1);
      right.elbow.rotation.z = up ? Math.sin(t * 11) * 0.55 - 0.2 : damp(right.elbow.rotation.z, cheering > 0 ? -0.3 : 0.25, 8, dt || 1);
      left.shoulder.rotation.z = damp(left.shoulder.rotation.z, cheering > 0 ? -2.7 : -0.3, 10, dt || 1);
      left.elbow.rotation.z = damp(left.elbow.rotation.z, cheering > 0 ? 0.3 : -0.25, 8, dt || 1);
      left.shoulder.rotation.x = right.shoulder.rotation.x = Math.sin(t * 2.2) * 0.04;

      const open = talking > 0 ? 0.5 + Math.sin(t * 22) * 0.5 : cheering > 0 ? 1 : 0;
      mouth.scale.y = damp(mouth.scale.y, 0.02 + open * 0.11, 18, dt || 1);
      mouth.position.y = -0.25 - mouth.scale.y * 0.6;
      grin.visible = true;
    },
  };
}
