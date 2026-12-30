/** The Counting House: a bottomless purse pours a fortune onto the big scale, and the Sorting Hat names the standing. */
import * as THREE from "three";
import type { Act, Ctx } from "./engine";
import { Coins } from "./coins";
import { makeHat } from "./hat";
import { Confetti, Motes, PARTY } from "./particles";
import { ball, blob, C, canvasTexture, clay, damp, frame, fuse, group, lathe, lights, live, metal, part, rand, scrap, shadowFloor, Spring, tube, type Metal } from "./kit";

const WEDGES = ["#b79cff", "#58b8ff", "#7af0b0", "#18c46e", "#ffc93c", "#ff6a4a"];

function dialTexture() {
  return canvasTexture(512, 512, (g) => {
    g.fillStyle = "#fff9ea";
    g.beginPath();
    g.arc(256, 256, 250, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (1.15 + (i / 6) * 0.7 * 2 + 0);
      const from = Math.PI * 0.8 + (i / 6) * Math.PI * 1.4;
      g.beginPath();
      g.moveTo(256, 256);
      g.arc(256, 256, 232, from, from + (Math.PI * 1.4) / 6);
      g.fillStyle = WEDGES[i];
      g.fill();
      void a;
    }
    g.fillStyle = "#fff9ea";
    g.beginPath();
    g.arc(256, 256, 120, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#2a1245";
    g.lineWidth = 14;
    g.beginPath();
    g.arc(256, 256, 243, 0, Math.PI * 2);
    g.stroke();
  });
}

export default function counting(ctx: Ctx): Act {
  const { tier, reduced, emit } = ctx;
  const props = ctx.props as { gold: number; silver: number; bronze: number; standing: number };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  lights(scene, tier, ctx.env, 7, [-4, 9, 6]);
  shadowFloor(scene, 30, 0.28);

  const gold = metal("#ffc531", 0.26);
  const emerald = clay(C.emerald, { rough: 0.35, rim: 0.4, rimColour: "#c9ffe2" });
  const cream = clay(C.cream, { rough: 0.6 });
  const ink = clay(C.ink, { rough: 0.5 });

  // The scale: a fat base with a dial, a neck, and a dish that sinks under the weight.
  const SCALE = { x: -0.9, z: 0, r: 1.5 };
  const scale = group(scene, [SCALE.x, 0, SCALE.z]);
  part(scale, lathe([[0, 0], [1.25, 0], [1.32, 0.12], [1.2, 0.3], [0.95, 1.25], [0.8, 1.4], [0, 1.4]], 32), emerald);
  part(scale, lathe([[1.28, 0], [1.36, 0.1], [1.26, 0.22], [1.2, 0.22]], 32), gold);
  const dial = part(scale, new THREE.CircleGeometry(0.62, 32), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.4 }), [0, 0.72, 1.14], 1, [-0.26, 0, 0]);
  dial.castShadow = false;
  part(scale, new THREE.TorusGeometry(0.64, 0.06, 8, 32), gold, [0, 0.72, 1.15], 1, [-0.26, 0, 0]);
  const needle = group(scale, [0, 0.72, 1.18]);
  needle.rotation.x = -0.26;
  const hand = live(part(needle, new THREE.BoxGeometry(0.07, 0.5, 0.03), ink, [0, 0.2, 0]));
  part(needle, ball(10), gold, [0, 0, 0.02], 0.08);
  void hand;
  part(scale, tube(16), gold, [0, 1.62, 0], [0.16, 0.5, 0.16]);
  const dish = group(scale, [0, 1.9, 0]);
  part(dish, lathe([[0, 0], [1.25, 0.02], [1.5, 0.18], [1.62, 0.36], [1.56, 0.4], [1.42, 0.24], [1.2, 0.1], [0, 0.08]], 40), gold);
  blob(scene, 2.2, [SCALE.x, 0.02, 0.2], 0.4);

  // The purse, hanging in the air and tipping.
  const purse = group(scene, [-2.3, 4.4, 0]);
  const sack = group(purse);
  part(sack, lathe([[0, 0], [0.55, 0.05], [0.85, 0.4], [0.9, 0.8], [0.7, 1.25], [0.36, 1.5], [0.3, 1.58], [0.5, 1.84], [0.44, 1.88], [0, 1.6]], 28), clay("#7a48ea", { rough: 0.6, rim: 0.45, rimColour: "#d9c8ff" }));
  part(sack, new THREE.TorusGeometry(0.34, 0.06, 8, 24), gold, [0, 1.55, 0], 1, [Math.PI / 2, 0, 0]);
  part(sack, new THREE.CylinderGeometry(0.34, 0.34, 0.06, 24), gold, [0, 0.75, 0.86], 1, [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) part(sack, ball(10), gold, [side * 0.45, 1.42, 0.1], 0.09);

  // The Hat, on a tall stool.
  const stool = group(scene, [2.25, 0, 0.2]);
  part(stool, tube(20), clay(C.pink, { rough: 0.4, rim: 0.4 }), [0, 1.36, 0], [0.82, 0.22, 0.82]);
  part(stool, tube(20), gold, [0, 1.22, 0], [0.86, 0.06, 0.86]);
  for (let i = 0; i < 3; i++) part(stool, tube(8), cream, [Math.cos(i * 2.094) * 0.5, 0.6, Math.sin(i * 2.094) * 0.5], [0.07, 1.2, 0.07], [Math.sin(i * 2.094) * 0.15, 0, -Math.cos(i * 2.094) * 0.15]);
  blob(scene, 1.3, [2.25, 0.02, 0.3], 0.35);
  fuse(scene);
  const hat = makeHat();
  hat.root.position.set(2.25, 1.47, 0.2);
  hat.root.rotation.y = -0.35;
  hat.root.scale.setScalar(1.15);
  scene.add(hat.root);

  const sparks = new Motes(tier === "low" ? 100 : 260, "spark");
  const confetti = new Confetti(tier === "low" ? 80 : 220);
  scene.add(sparks.points, confetti.mesh);

  let clinks = 0;
  const total = props.gold + props.silver + props.bronze;
  const coins = new Coins(Math.max(props.gold, props.silver, props.bronze, 1) + 2, {
    hit(coin, speed) {
      if (clinks > 0) return;
      clinks = 0.045;
      emit("sound", ["clink", coin.metal, Math.min(1, speed / 9)]);
    },
  });
  let dishY = 1.9;
  const inDish = (x: number, z: number) => Math.hypot(x - SCALE.x, z - SCALE.z) < SCALE.r;
  coins.floorAt = (coin) => (inDish(coin.p.x, coin.p.z) ? dishY + 0.1 : 0);
  coins.bounds = (coin) => {
    const dx = coin.p.x - SCALE.x;
    const dz = coin.p.z - SCALE.z;
    const d = Math.hypot(dx, dz);
    if (d > SCALE.r - 0.32 && d < SCALE.r + 0.1 && coin.p.y < dishY + 0.5 && coin.p.y > dishY - 0.2) {
      const k = (SCALE.r - 0.32) / d;
      coin.p.x = SCALE.x + dx * k;
      coin.p.z = SCALE.z + dz * k;
      coin.v.x *= -0.15;
      coin.v.z *= -0.15;
    }
  };
  scene.add(coins.root);

  const sink = new Spring(0, 70, 7);
  const swing = new Spring(-1.15, 40, 5);
  const tip = new Spring(0, 60, 9);
  let queue: Metal[] = [];
  let feed = 0;
  let phase: "wait" | "pour" | "ponder" | "done" = "wait";
  let clock = 0;
  let landed = 0;
  const tmp = new THREE.Vector3();

  const fill = () => {
    const list = [...Array(props.gold).fill("gold"), ...Array(props.silver).fill("silver"), ...Array(props.bronze).fill("bronze")] as Metal[];
    for (let i = list.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  const verdict = () => {
    phase = "done";
    hat.shout(1.6);
    swing.to = -1.15 + (props.standing / 5) * 2.3;
    hat.root.getWorldPosition(tmp);
    confetti.burst(tier === "low" ? 70 : 200, { x: tmp.x - 1.2, y: 3.2, z: 0.6 }, PARTY, 7.5);
    sparks.burst(tier === "low" ? 30 : 70, { x: tmp.x, y: 3.2, z: 0.6 }, ["#ffe9a8", "#ffffff", "#7af0b0"], { speed: 5, life: 1.3, size: 0.6, gravity: -2 });
    emit("sorted");
    emit("sound", ["fanfare"]);
  };
  const start = () => {
    coins.clear();
    landed = 0;
    dishY = 1.9;
    sink.at = sink.to = 0;
    swing.to = -1.15;
    if (reduced) {
      for (const kind of fill()) {
        const a = rand(Math.PI * 2);
        const r = rand(0, 0.95);
        coins.place(kind, [SCALE.x + Math.cos(a) * r, 2.02 + rand(0, 0.22), SCALE.z + Math.sin(a) * r], 0.15);
      }
      swing.at = swing.to = -1.15 + (props.standing / 5) * 2.3;
      phase = "done";
      emit("pouring");
      emit("sorted");
      return;
    }
    queue = fill();
    phase = "pour";
    clock = 0;
    tip.to = 1;
    emit("pouring");
  };

  return {
    scene,
    camera,
    resize(w, h) {
      const aspect = w / h;
      const d = frame(camera, 6.7, 6.5, aspect) + 1.2;
      camera.position.set(0.25, 4.2, d);
      camera.lookAt(0.05, 2.75, 0);
      sparks.fit(camera, ctx.renderer);
    },
    on(name) {
      if (name === "start" || name === "again") start();
    },
    pointer(kind, x, y) {
      if (kind !== "tap" || phase !== "done") return;
      // A tap after the verdict tosses in a few more for fun and makes the Hat grumble.
      hat.ponder(0.9);
      for (let i = 0; i < 3; i++) coins.add("gold", [SCALE.x + rand(-0.5, 0.5) + x * 0.3, 5 + y * 0, rand(-0.4, 0.4)], [0, -1, 0]);
    },
    update(dt, t) {
      clinks = Math.max(0, clinks - dt);
      clock += dt;
      if (phase === "pour") {
        feed -= dt;
        const every = Math.max(0.03, Math.min(0.09, 2.6 / Math.max(1, total)));
        while (queue.length && feed <= 0) {
          feed += every;
          sack.getWorldPosition(tmp);
          coins.add(queue.pop()!, [tmp.x + 1.25 + rand(-0.12, 0.12), tmp.y + 0.7, rand(-0.2, 0.2)], [rand(1.2, 2), rand(-1, 0.5), rand(-0.5, 0.5)]);
        }
        if (!queue.length) {
          tip.to = 0;
          if (clock > 1.2 && (coins.coins.every((c) => c.asleep || c.age > 1.6) || clock > 7)) {
            phase = "ponder";
            clock = 0;
            hat.ponder(1);
            emit("sound", ["hmm"]);
          }
        }
      } else if (phase === "ponder" && clock > 1.05) verdict();

      // The dish sinks as the coins land, and takes them down with it.
      landed = 0;
      for (const coin of coins.coins) if (coin.p.y < dishY + 0.9 && inDish(coin.p.x, coin.p.z)) landed++;
      sink.to = Math.min(0.42, (landed / Math.max(8, total)) * 0.42);
      const before = dishY;
      sink.step(dt);
      dishY = 1.9 - sink.at;
      dish.position.y = dishY;
      for (const coin of coins.coins) if (coin.asleep && coin.p.y > 1.2 && inDish(coin.p.x, coin.p.z)) coin.p.y += dishY - before;

      swing.step(dt);
      needle.rotation.z = -swing.at + (phase === "pour" ? Math.sin(t * 17) * 0.08 : 0);
      tip.step(dt);
      purse.position.y = 4.4 + Math.sin(t * 1.6) * 0.08;
      sack.rotation.z = -tip.at * 1.95 + (phase === "pour" && queue.length ? Math.sin(t * 28) * 0.06 : Math.sin(t * 1.2) * 0.05);
      hat.update(dt, t);
      coins.update(dt);
      sparks.update(dt);
      confetti.update(dt, t);
      void damp;
    },
    dispose() {
      scrap(scene);
    },
  };
}
