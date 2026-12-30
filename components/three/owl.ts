/** A post owl: round, wide-eyed and carrying a sealed letter. Perches, flaps and flies. */
import * as THREE from "three";
import { ball, blinker, clay, cone, eye, fuse, group, metal, part, Spring } from "./kit";

export type Owl = ReturnType<typeof makeOwl>;

export function makeOwl(colour = "#fff3d6", accent = "#b79cff") {
  const root = new THREE.Group();
  const down = clay(colour, { rough: 0.7, rim: 0.4, rimColour: "#ffffff" });
  const feather = clay(accent, { rough: 0.65 });
  const beak = metal("#ffb52e", 0.35);
  const dark = clay("#2a1245", { rough: 0.4 });

  const body = group(root, [0, 0.55, 0]);
  part(body, ball(28), down, [0, 0, 0], [0.5, 0.56, 0.46]);
  // Chest feathers: rows of little scallops.
  for (let row = 0; row < 3; row++) for (let i = -1; i <= 1; i++) part(body, ball(10), feather, [i * 0.15 + (row % 2) * 0.075 - 0.035, -0.02 - row * 0.13, 0.4 - row * 0.03 - Math.abs(i) * 0.05], [0.07, 0.06, 0.03]);
  // Face disc, tufts and beak.
  const head = group(body, [0, 0.3, 0.06]);
  for (const side of [-1, 1]) {
    part(head, ball(20), feather, [side * 0.19, 0.05, 0.26], [0.23, 0.23, 0.12]);
    part(head, cone(10), feather, [side * 0.3, 0.36, 0.02], [0.1, 0.3, 0.07], [0, 0, side * -0.5]);
  }
  const eyes = [-1, 1].map((side) => eye(head, 0.15, [side * 0.19, 0.06, 0.3], "#ffb52e", down));
  part(head, cone(10), beak, [0, -0.08, 0.44], [0.07, 0.16, 0.07], [Math.PI * 0.62, 0, 0]);
  // Wings: each a shoulder pivot with three long feathers.
  const wings = [-1, 1].map((side) => {
    const pivot = group(body, [side * 0.42, 0.14, -0.02]);
    for (let i = 0; i < 4; i++) part(pivot, ball(12), i % 2 ? down : feather, [side * (0.16 + i * 0.13), -0.1 - i * 0.02, -i * 0.03], [0.24 - i * 0.02, 0.08, 0.2 - i * 0.03], [0, 0, side * -0.25]);
    return pivot;
  });
  // Feet, tail and the letter.
  for (const side of [-1, 1]) for (let c = -1; c <= 1; c++) part(root, cone(6), beak, [side * 0.17 + c * 0.055, 0.04, 0.12], [0.03, 0.16, 0.03], [1.4, 0, 0]);
  part(body, cone(8), feather, [0, -0.38, -0.36], [0.22, 0.36, 0.06], [-2.2, 0, 0]);
  const letter = group(root, [0, -0.08, 0.16]);
  part(letter, new THREE.BoxGeometry(0.62, 0.02, 0.42), clay("#fffaf0", { rough: 0.8 }), [0, 0, 0]);
  part(letter, new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), clay("#ff5a4f", { rough: 0.35 }), [0, 0.015, 0]);

  fuse(root);

  const blink = blinker();
  const bob = new Spring(0, 80, 8);
  let flying = false;
  let hoot = 0;

  return {
    root,
    letter,
    set flying(value: boolean) {
      flying = value;
    },
    get flying() {
      return flying;
    },
    /** A startled hop: head spin and a ruffle. */
    hoot() {
      hoot = 0.8;
      bob.kick(3);
    },
    update(dt: number, t: number) {
      hoot = Math.max(0, hoot - dt);
      bob.step(dt);
      const beat = flying ? Math.sin(t * 13) : 0;
      wings[0].rotation.z = flying ? 0.3 + beat * 0.85 : 1.25 + Math.sin(t * 1.7) * 0.03 - hoot * 1.2;
      wings[1].rotation.z = flying ? -0.3 - beat * 0.85 : -1.25 - Math.sin(t * 1.7) * 0.03 + hoot * 1.2;
      body.position.y = 0.55 + (flying ? -beat * 0.05 : Math.sin(t * 2) * 0.012) + bob.at * 0.12;
      body.rotation.x = flying ? 0.5 : 0;
      head.rotation.y = hoot > 0 ? Math.sin((0.8 - hoot) * 8) * 1.1 : Math.sin(t * 0.7) * 0.25;
      head.rotation.z = Math.sin(t * 0.5) * 0.08;
      head.rotation.x = flying ? -0.4 : 0;
      const shut = blink(dt);
      for (const e of eyes) e.shut(shut);
      letter.rotation.z = flying ? Math.sin(t * 5) * 0.12 : 0;
    },
  };
}
