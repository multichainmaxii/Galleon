/** The Exchange: a goblin coin-counting machine. Pull the lever and the sum clatters out in gold, silver and bronze. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Act, Ctx } from "./engine";
import { Coins } from "./coins";
import { makeGoblin } from "./goblin";
import { Motes } from "./particles";
import { ball, blob, C, clay, damp, frame, fuse, glass, group, lathe, lights, live, metal, part, rand, scrap, shadowFloor, Spring, tube, type Metal } from "./kit";

export default function machine(ctx: Ctx): Act {
  const { tier, reduced, emit } = ctx;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  lights(scene, tier, ctx.env, 6, [-3.5, 8, 6]);
  shadowFloor(scene, 30, 0.28);

  const gold = metal("#ffc531", 0.26);
  const emerald = clay(C.emerald, { rough: 0.35, rim: 0.4, rimColour: "#c9ffe2" });
  const cream = clay(C.cream, { rough: 0.6 });
  const pink = clay(C.pink, { rough: 0.3, rim: 0.4 });
  const ink = clay(C.ink, { rough: 0.5 });

  const body = group(scene, [0.2, 0, 0]);
  part(body, new RoundedBoxGeometry(2.7, 2.3, 1.7, 5, 0.34), emerald, [0, 1.45, 0]);
  part(body, new RoundedBoxGeometry(3, 0.34, 2, 4, 0.14), gold, [0, 0.22, 0]);
  part(body, new RoundedBoxGeometry(2.2, 0.95, 0.12, 4, 0.1), cream, [0, 1.85, 0.84]);
  // Three gauges, one for each coin.
  const dials = (["gold", "silver", "bronze"] as Metal[]).map((kind, i) => {
    const hub = group(body, [(i - 1) * 0.68, 1.85, 0.92]);
    part(hub, new THREE.TorusGeometry(0.25, 0.05, 8, 24), metal(kind === "gold" ? "#ffc531" : kind === "silver" ? "#e3e8f4" : "#d9824a", 0.3));
    part(hub, new THREE.CircleGeometry(0.24, 24), clay("#ffffff", { rough: 0.4 }));
    const needle = live(part(hub, new THREE.BoxGeometry(0.04, 0.2, 0.02), ink, [0, 0, 0.03]));
    needle.geometry.translate(0, 0.08, 0);
    return needle;
  });
  // The chute and its mouth.
  part(body, new RoundedBoxGeometry(1.1, 0.5, 0.5, 4, 0.12), ink, [0, 0.92, 0.72]);
  part(body, new THREE.BoxGeometry(1, 0.06, 1), gold, [0, 0.66, 1.2], 1, [0.42, 0, 0]);
  for (const x of [-0.5, 0.5]) part(body, new THREE.BoxGeometry(0.06, 0.2, 1), gold, [x, 0.72, 1.2], 1, [0.42, 0, 0]);
  // Glass hopper on top, half full.
  part(body, lathe([[0.5, 0], [0.62, 0.1], [0.62, 0.16], [0, 0.16]], 24), gold, [0, 2.58, 0]);
  const dome = part(body, new THREE.SphereGeometry(0.95, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), glass("#d9fff0", 0.24), [0, 3.25, 0]);
  dome.castShadow = false;
  dome.renderOrder = 3;
  const hopper = group(body, [0, 2.78, 0]);
  const hopperCoin = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16);
  for (let i = 0; i < (tier === "low" ? 14 : 26); i++) {
    const a = rand(Math.PI * 2);
    const r = rand(0, 0.5);
    part(hopper, hopperCoin, i % 5 === 0 ? metal("#e3e8f4", 0.3) : gold, [Math.cos(a) * r, rand(0, 0.5) * (1 - r), Math.sin(a) * r], 1, [rand(-0.6, 0.6), rand(3), rand(-0.6, 0.6)]);
  }
  for (const x of [-1, 1]) for (const z of [-0.6, 0.6]) part(body, ball(10), gold, [x * 1.15, 2.42, z], 0.09);

  // The lever.
  const lever = group(body, [1.42, 1.25, 0.1]);
  part(body, tube(16), gold, [1.42, 1.25, 0.1], [0.2, 0.26, 0.2], [0, 0, Math.PI / 2]);
  part(lever, tube(10), cream, [0.14, 0.62, 0], [0.065, 1.25, 0.065]);
  const knob = part(lever, ball(20), pink, [0.14, 1.32, 0], 0.24);

  // The tray the coins land in.
  const TRAY = { x: 0.2, z: 2.35, r: 1.25 };
  part(scene, lathe([[0, 0.06], [1.2, 0.06], [1.42, 0.26], [1.5, 0.26], [1.3, 0], [0, 0]], 36), clay(C.cream, { rough: 0.4, rim: 0.3 }), [TRAY.x, 0, TRAY.z]);
  blob(scene, 2.6, [0.2, 0.02, 0.3], 0.35);

  const goblin = makeGoblin();
  goblin.root.position.set(-2.3, 0, 0.9);
  goblin.root.rotation.y = 0.5;
  goblin.root.scale.setScalar(1.35);
  fuse(scene);
  scene.add(goblin.root);

  const sparks = new Motes(tier === "low" ? 60 : 140, "spark");
  scene.add(sparks.points);
  let clinks = 0;
  const coins = new Coins(tier === "low" ? 20 : 34, {
    hit(coin, speed) {
      if (clinks > 0) return;
      clinks = 0.06;
      emit("sound", ["clink", coin.metal, Math.min(1, speed / 8)]);
    },
  });
  coins.floorAt = (coin) => (Math.hypot(coin.p.x - TRAY.x, coin.p.z - TRAY.z) < TRAY.r + 0.1 ? 0.08 : 0);
  coins.bounds = (coin) => {
    const dx = coin.p.x - TRAY.x;
    const dz = coin.p.z - TRAY.z;
    const d = Math.hypot(dx, dz);
    if (d > TRAY.r - 0.25 && d < TRAY.r + 0.3 && coin.p.y < 0.5) {
      const k = (TRAY.r - 0.25) / d;
      coin.p.x = TRAY.x + dx * k;
      coin.p.z = TRAY.z + dz * k;
      coin.v.x *= -0.2;
      coin.v.z *= -0.2;
    }
  };
  scene.add(coins.root);

  const pull = new Spring(0, 120, 9);
  const shake = new Spring(0, 300, 9);
  const want = { gold: 4, silver: 3, bronze: 5 };
  const reads = [0.4, 0.3, 0.5];
  let queue: Metal[] = [];
  let feed = 0;
  let dragging = false;
  let dragFrom = 0;
  const pointer = { x: 0, y: 0 };
  const tmp = new THREE.Vector3();

  const fire = () => {
    if (queue.length) return;
    coins.clear();
    queue = [...Array(want.gold).fill("gold"), ...Array(want.silver).fill("silver"), ...Array(want.bronze).fill("bronze")] as Metal[];
    if (reduced) {
      for (const kind of queue) coins.place(kind, [TRAY.x + rand(-0.8, 0.8), 0.13 + rand(0, 0.2), TRAY.z + rand(-0.8, 0.8)], 0.1);
      queue = [];
    } else {
      for (let i = queue.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      pull.kick(-16);
      shake.kick(8);
      goblin.cheer(1.2);
    }
    emit("pull");
    emit("sound", ["thud"]);
  };
  const onKnob = (x: number, y: number) => {
    knob.getWorldPosition(tmp).project(camera);
    return Math.hypot((tmp.x - x) * camera.aspect, tmp.y - y) < 0.24;
  };

  return {
    scene,
    camera,
    resize(w, h) {
      const aspect = w / h;
      const d = frame(camera, 6.6, 5.2, aspect) + 1.6;
      camera.position.set(0.9, 3.5, d);
      camera.lookAt(0, 1.45, 0.7);
      sparks.fit(camera, ctx.renderer);
    },
    on(name, detail) {
      if (name === "amount") {
        const d = detail as { gold: number; silver: number; bronze: number; reads: number[] };
        Object.assign(want, { gold: d.gold, silver: d.silver, bronze: d.bronze });
        reads.splice(0, 3, ...d.reads);
      }
      if (name === "pull") fire();
    },
    pointer(kind, x, y) {
      pointer.x = x;
      pointer.y = y;
      if (kind === "down" && onKnob(x, y)) {
        dragging = true;
        dragFrom = y;
      }
      if (kind === "up" && dragging) {
        dragging = false;
        if (dragFrom - y > 0.12) fire();
      }
      if (kind === "tap") fire();
    },
    update(dt, t) {
      clinks = Math.max(0, clinks - dt);
      pull.to = dragging ? Math.max(-1.1, Math.min(0, (pointer.y - dragFrom) * 2.2)) : 0;
      pull.step(dt);
      shake.step(dt);
      lever.rotation.x = -pull.at * 1.1;
      body.rotation.z = shake.at * 0.02;
      body.position.y = Math.abs(shake.at) * 0.03;
      hopper.rotation.y += dt * (0.3 + Math.abs(shake.at) * 6);
      for (let i = 0; i < 3; i++) dials[i].rotation.z = damp(dials[i].rotation.z, 2.2 - reads[i] * 4.4 + (queue.length ? Math.sin(t * 30 + i) * 0.5 : 0), 6, dt || 1);

      feed -= dt;
      if (queue.length && feed <= 0) {
        feed = 0.055;
        const kind = queue.pop()!;
        coins.add(kind, [0.2 + rand(-0.3, 0.3), 0.95, 0.95], [rand(-0.5, 0.5), 0.6, rand(2.6, 3.8)]);
        if (Math.random() < 0.5) sparks.burst(3, { x: 0.2, y: 0.9, z: 1.2 }, ["#ffe9a8", "#ffffff"], { speed: 1.6, life: 0.5, size: 0.3 });
        if (!queue.length) emit("paid");
      }
      goblin.look(pointer.x + 0.4, pointer.y);
      goblin.update(dt, t);
      coins.update(dt);
      sparks.update(dt);
    },
    dispose() {
      scrap(scene);
    },
  };
}
