/** The Sorting Hat: an old, patched, pointed hat with a face in its folds and a great deal to say. */
import * as THREE from "three";
import { ball, clay, damp, fuse, group, lathe, lerp, live, metal, part, Spring } from "./kit";

export type Hat = ReturnType<typeof makeHat>;

export function makeHat() {
  const root = new THREE.Group();
  const felt = clay("#a8642f", { rough: 0.85, rim: 0.4, rimColour: "#ffd9a0" });
  const feltDark = clay("#7a421c", { rough: 0.85 });
  const dark = clay("#2a1245", { rough: 0.6 });
  const band = clay("#6a2fd6", { rough: 0.5 });
  const gold = metal("#ffc531", 0.3);

  const squash = group(root, [0, 0.1, 0]);
  // Wavy brim.
  const brim = part(squash, lathe([[0, 0.1], [0.5, 0.1], [0.92, 0.04], [1.05, 0.0], [0.92, -0.02], [0.5, 0.02], [0, 0.02]], 36), felt);
  const pos = brim.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    pos.setY(i, pos.getY(i) + Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 3) * 0.07 * r * r);
  }
  brim.geometry.computeVertexNormals();

  // The crown is four tapering sections, each a joint, so the point can flop and whip.
  const sizes = [0.58, 0.47, 0.33, 0.19, 0.06];
  const heights = [0.5, 0.45, 0.42, 0.42];
  const joints: THREE.Group[] = [];
  let parent: THREE.Object3D = squash;
  let y = 0.06;
  for (let i = 0; i < 4; i++) {
    const joint = group(parent, [0, y, 0]);
    part(joint, new THREE.CylinderGeometry(sizes[i + 1], sizes[i], heights[i], 24, 1, true), felt, [0, heights[i] / 2, 0]);
    part(joint, ball(16), felt, [0, heights[i], 0], [sizes[i + 1] * 1.03, sizes[i + 1] * 0.6, sizes[i + 1] * 1.03]);
    joints.push(joint);
    parent = joint;
    y = heights[i];
  }
  part(joints[3], ball(10), felt, [0, heights[3], 0], 0.07);
  part(joints[0], new THREE.CylinderGeometry(0.565, 0.6, 0.13, 24, 1, true), band, [0, 0.09, 0]);
  part(joints[0], new THREE.BoxGeometry(0.17, 0.17, 0.05), gold, [0, 0.09, 0.57]);
  // A patch and a few stitches.
  part(joints[1], new THREE.BoxGeometry(0.2, 0.18, 0.03), feltDark, [0.3, 0.26, 0.26], 1, [0, 0.85, 0.2]);
  part(joints[2], new THREE.BoxGeometry(0.14, 0.12, 0.03), band, [-0.2, 0.2, 0.15], 1, [0, -0.9, -0.2]);

  // The face lives on the first two sections: hooded eyes under heavy brow folds, and a mouth that is a rip in the felt.
  const face = group(joints[0], [0, 0, 0]);
  const eyes = [-1, 1].map((side) => {
    const socket = group(face, [side * 0.2, 0.46, 0.44]);
    part(socket, ball(14), dark, [0, 0, 0], [0.1, 0.085, 0.06]);
    const spark = part(socket, ball(8), new THREE.MeshBasicMaterial({ color: "#ffe9a8" }), [side * -0.015, 0.0, 0.05], 0.03);
    const brow = part(socket, ball(12), felt, [side * 0.02, 0.1, 0.03], [0.17, 0.07, 0.1], [0, 0, side * -0.35]);
    return { socket, spark, brow };
  });
  const mouth = part(face, ball(16), dark, [0, 0.25, 0.5], [0.26, 0.03, 0.08]);
  const lip = part(face, ball(14), felt, [0, 0.2, 0.52], [0.3, 0.06, 0.1]);

  live(mouth, lip, ...eyes.flatMap((e) => [e.spark, e.brow]));
  fuse(root);

  const bend = new Spring(0, 60, 5);
  const stretch = new Spring(0, 200, 10);
  let shouting = 0;
  let mood = 0;

  return {
    root,
    /** Throw the head back and bellow. */
    shout(seconds = 1.5) {
      shouting = seconds;
      stretch.kick(7);
      bend.kick(-5);
    },
    /** A thoughtful "hmm": lean and narrow the eyes. */
    ponder(seconds = 1.2) {
      mood = seconds;
      bend.kick(2.5);
    },
    update(dt: number, t: number) {
      shouting = Math.max(0, shouting - dt);
      mood = Math.max(0, mood - dt);
      bend.to = mood > 0 ? 0.5 : 0;
      bend.step(dt);
      stretch.step(dt);
      const s = Math.max(-0.3, Math.min(0.4, stretch.at));
      squash.scale.set(1 - s * 0.45, 1 + s, 1 - s * 0.45);
      // The point trails behind the base, each joint a little more than the last.
      for (let i = 0; i < joints.length; i++) {
        joints[i].rotation.z = (0.1 + i * 0.12) * (1 + Math.sin(t * 1.4 + i * 0.7) * 0.25) + bend.at * 0.22 * (i + 1) * 0.5;
        joints[i].rotation.x = Math.sin(t * 1.1 + i) * 0.03 - (shouting > 0 ? 0.08 : 0);
      }
      const open = shouting > 0 ? 0.6 + Math.sin(t * 26) * 0.4 : 0;
      mouth.scale.y = damp(mouth.scale.y, 0.03 + open * 0.2, 20, dt || 1);
      mouth.position.y = 0.25 - mouth.scale.y * 0.4;
      lip.position.y = 0.2 - mouth.scale.y * 0.9;
      for (const e of eyes) {
        e.socket.scale.y = lerp(1, 0.45, mood > 0 ? 1 : 0) * (shouting > 0 ? 1.25 : 1);
        e.brow.position.y = 0.1 + (shouting > 0 ? 0.06 : 0) - (mood > 0 ? 0.03 : 0);
        e.spark.visible = true;
      }
    },
  };
}
