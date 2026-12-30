/** The bank hall: the goblin at his counter, the dragon asleep on the vault's overflow, owls overhead. Tap for coins. */
import * as THREE from "three";
import type { Act, Ctx } from "./engine";
import { Coins } from "./coins";
import { makeDragon } from "./dragon";
import { makeGoblin } from "./goblin";
import { makeOwl } from "./owl";
import { Confetti, Motes, PARTY } from "./particles";
import { ball, blob, C, canvasTexture, clay, cone, damp, frame, fuse, glow, group, lathe, lights, metal, part, rand, ring, scrap, tube, type Metal } from "./kit";

function skyTexture() {
  return canvasTexture(512, 768, (g) => {
    const fill = g.createLinearGradient(0, 0, 0, 768);
    fill.addColorStop(0, "#1d0b5c");
    fill.addColorStop(0.55, "#6a35d8");
    fill.addColorStop(0.85, "#ff8fc0");
    fill.addColorStop(1, "#ffd08a");
    g.fillStyle = fill;
    g.fillRect(0, 0, 512, 768);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${rand(0.4, 1)})`;
      g.beginPath();
      g.arc(rand(512), rand(560), rand(0.8, 2.6), 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#fff3c4";
    g.beginPath();
    g.arc(360, 190, 70, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#3a1a96";
    g.beginPath();
    g.arc(392, 168, 62, 0, Math.PI * 2);
    g.fill();
    // Towers on the horizon.
    g.fillStyle = "#2a1070";
    for (const [x, w, h] of [[40, 50, 210], [110, 36, 150], [170, 60, 260], [300, 44, 170], [380, 70, 230], [460, 40, 140]] as const) {
      g.fillRect(x, 768 - h, w, h);
      g.beginPath();
      g.moveTo(x - 8, 768 - h);
      g.lineTo(x + w / 2, 768 - h - w * 1.3);
      g.lineTo(x + w + 8, 768 - h);
      g.fill();
      g.fillStyle = "#ffd36b";
      g.fillRect(x + w / 2 - 5, 768 - h + 30, 10, 16);
      g.fillStyle = "#2a1070";
    }
  });
}

function floorTexture() {
  const texture = canvasTexture(512, 512, (g) => {
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.fillStyle = (x + y) % 2 ? "#fff3d6" : "#9df0c4";
        g.fillRect(x * 128, y * 128, 128, 128);
        g.strokeStyle = "rgba(42,18,69,.16)";
        g.lineWidth = 5;
        g.strokeRect(x * 128, y * 128, 128, 128);
      }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(7, 7);
  return texture;
}

function bannerTexture() {
  return canvasTexture(256, 512, (g) => {
    g.fillStyle = "#12b866";
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(256, 0);
    g.lineTo(256, 430);
    g.lineTo(128, 512);
    g.lineTo(0, 430);
    g.fill();
    g.strokeStyle = "#ffc93c";
    g.lineWidth = 16;
    g.stroke();
    g.fillStyle = "#ffc93c";
    g.beginPath();
    g.arc(128, 210, 84, 0, Math.PI * 2);
    g.fill();
    g.font = '130px "Spicy Rice", Georgia, serif';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#2a1245";
    g.fillText("G", 128, 220);
  });
}

export default function hall(ctx: Ctx): Act {
  const { tier, reduced, emit } = ctx;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#5b2fc9");
  scene.fog = new THREE.Fog("#5b2fc9", 16, 38);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  const key = lights(scene, tier, ctx.env, 11, [-5, 10, 7]);
  key.target.position.set(0, 0, -3);
  scene.add(key.target);

  const gold = metal("#ffc531", 0.26);
  const cream = clay(C.cream, { rough: 0.6 });
  const violet = clay("#7a48ea", { rough: 0.7, rim: 0.2 });
  const emerald = clay(C.emerald, { rough: 0.4, rim: 0.35, rimColour: "#c9ffe2" });
  const ink = clay(C.ink, { rough: 0.5 });

  // Room.
  const floor = part(scene, new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.32, envMapIntensity: 0.7 }), [0, 0, -4], 1, [-Math.PI / 2, 0, 0]);
  floor.castShadow = false;
  part(scene, new THREE.PlaneGeometry(30, 16), violet, [0, 8, -11], 1).castShadow = false;
  for (const side of [-1, 1]) part(scene, new THREE.PlaneGeometry(30, 16), violet, [side * 9, 8, -4], 1, [0, side * -Math.PI / 2, 0]).castShadow = false;
  part(scene, new THREE.BoxGeometry(30, 0.5, 0.3), cream, [0, 0.25, -10.85]);

  // The great window.
  const windowRoot = group(scene, [-2.4, 0, -10.8]);
  const arch = new THREE.Shape();
  arch.moveTo(-2, 0);
  arch.lineTo(-2, 4.4);
  arch.absarc(0, 4.4, 2, Math.PI, 0, true);
  arch.lineTo(2, 0);
  part(windowRoot, new THREE.ShapeGeometry(arch, 24), new THREE.MeshBasicMaterial({ map: (() => {
    const t = skyTexture();
    t.repeat.set(0.25, 1 / 6.4);
    t.offset.set(0.5, 0);
    return t;
  })(), toneMapped: false }), [0, 1.1, 0.02]).castShadow = false;
  part(windowRoot, new THREE.TorusGeometry(2, 0.16, 10, 28, Math.PI), gold, [0, 5.5, 0.1]);
  for (const x of [-2, 0, 2]) part(windowRoot, new THREE.BoxGeometry(x ? 0.3 : 0.14, x ? 4.5 : 6.3, 0.2), gold, [x, x ? 3.3 : 4.2, 0.1]);
  for (const y of [1.1, 3.3]) part(windowRoot, new THREE.BoxGeometry(4.2, y === 1.1 ? 0.3 : 0.14, 0.2), gold, [0, y, 0.1]);
  glow(windowRoot, "#ffd9f0", 9, [0, 4, 0.6], 0.35);

  // Columns down both sides.
  const column = lathe([[0, 0], [0.62, 0], [0.62, 0.28], [0.5, 0.4], [0.4, 0.62], [0.36, 6.6], [0.46, 6.85], [0.62, 7], [0.62, 7.3], [0, 7.3]], 24);
  const cap = lathe([[0.42, 6.55], [0.5, 6.75], [0.66, 6.98], [0.66, 7.32], [0, 7.32]], 24);
  const base = lathe([[0, 0], [0.66, 0], [0.66, 0.3], [0.52, 0.42], [0.42, 0.66], [0, 0.66]], 24);
  for (const side of [-1, 1])
    for (const z of [0.5, -3.5, -7.5]) {
      const at: [number, number, number] = [side * 6.2, 0, z];
      part(scene, column, cream, at);
      part(scene, cap, gold, at);
      part(scene, base, emerald, at);
    }

  // Banners that sway.
  const bannerMap = bannerTexture();
  const banners = [-1, 1].map((side) => {
    const pivot = group(scene, [side * 4.6, 6.6, -9.2]);
    const cloth = part(pivot, new THREE.PlaneGeometry(1.5, 3), new THREE.MeshStandardMaterial({ map: bannerMap, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }), [0, -1.5, 0]);
    cloth.castShadow = false;
    part(pivot, tube(10), gold, [0, 0, 0], [0.05, 1.9, 0.05], [0, 0, Math.PI / 2]);
    return pivot;
  });

  // The counter, and the goblin behind it.
  const desk = group(scene, [-1.7, 0, -2.6]);
  part(desk, new THREE.CylinderGeometry(1.9, 1.7, 1.5, 32, 1, false, -Math.PI * 0.5, Math.PI), emerald, [0, 0.75, 0], [1, 1, 0.62], [0, Math.PI / 2, 0]);
  part(desk, new THREE.CylinderGeometry(2.05, 2.05, 0.16, 32, 1, false, -Math.PI * 0.5, Math.PI), gold, [0, 1.56, 0], [1, 1, 0.66], [0, Math.PI / 2, 0]);
  for (let i = -2; i <= 2; i++) part(desk, ball(10), gold, [Math.sin(i * 0.5) * 1.82, 0.8, Math.cos(i * 0.5) * 1.82 * 0.62], 0.09);
  part(desk, new THREE.BoxGeometry(3.9, 1.5, 0.2), clay("#0e9d57", { rough: 0.5 }), [0, 0.75, -0.02]);
  // Bell, ledger and coin stacks on the counter.
  const bell = group(desk, [1.15, 1.64, 0.55]);
  part(bell, new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold);
  part(bell, ball(8), gold, [0, 0.22, 0], 0.05);
  part(bell, tube(16), ink, [0, 0, 0], [0.24, 0.03, 0.24]);
  part(desk, new THREE.BoxGeometry(0.75, 0.1, 0.55), clay("#ff6fb5", { rough: 0.5 }), [-1.05, 1.69, 0.5], 1, [0, 0.3, 0]);
  part(desk, new THREE.BoxGeometry(0.68, 0.04, 0.5), cream, [-1.05, 1.75, 0.5], 1, [0, 0.3, 0]);
  for (const [x, z, n] of [[0.45, 0.85, 6], [0.72, 0.62, 4], [-0.3, 0.95, 3]] as const)
    for (let i = 0; i < n; i++) part(desk, new THREE.CylinderGeometry(0.15, 0.15, 0.045, 18), gold, [x + rand(-0.01, 0.01), 1.665 + i * 0.047, z + rand(-0.01, 0.01)]);
  blob(scene, 3, [-1.7, 0.02, -2.2], 0.35);

  const goblin = makeGoblin();
  goblin.root.position.set(-1.7, 0.72, -3.15);
  goblin.root.scale.setScalar(1.75);
  scene.add(goblin.root);
  const goblinBase = 0.72;

  // The vault door, with a wheel that turns.
  const vault = group(scene, [4.1, 2.6, -10.2]);
  part(vault, new THREE.TorusGeometry(2.45, 0.34, 14, 40), cream);
  part(vault, new THREE.CylinderGeometry(2.3, 2.3, 0.4, 40), emerald, [0, 0, 0.05], 1, [Math.PI / 2, 0, 0]);
  part(vault, new THREE.TorusGeometry(1.8, 0.1, 10, 40), gold, [0, 0, 0.28]);
  for (let i = 0; i < 12; i++) part(vault, ball(10), gold, [Math.cos((i / 12) * Math.PI * 2) * 2.05, Math.sin((i / 12) * Math.PI * 2) * 2.05, 0.27], 0.11);
  const wheel = group(vault, [0, 0, 0.42]);
  part(wheel, new THREE.TorusGeometry(0.85, 0.1, 10, 28), gold);
  for (let i = 0; i < 3; i++) part(wheel, tube(10), gold, [0, 0, 0], [0.07, 1.9, 0.07], [0, 0, (i / 3) * Math.PI]);
  part(wheel, ball(16), gold, [0, 0, 0.06], [0.3, 0.3, 0.2]);
  for (let i = 0; i < 6; i++) part(wheel, ball(10), cream, [Math.cos((i / 6) * Math.PI * 2) * 0.98, Math.sin((i / 6) * Math.PI * 2) * 0.98, 0], 0.13);

  // The dragon on the overflow.
  const heap = group(scene, [3.5, 0, -5.4]);
  part(heap, ball(24), gold, [0, -0.2, 0], [2.3, 0.75, 1.8]);
  blob(scene, 3.2, [3.5, 0.02, -5.2], 0.4);
  const smoke = new Motes(tier === "low" ? 24 : 48, "puff");
  const sparks = new Motes(tier === "low" ? 120 : tier === "mid" ? 220 : 360, "spark");
  const dragon = makeDragon({ smoke, sparks });
  dragon.root.position.set(3.4, 0.5, -5.5);
  dragon.root.rotation.y = -0.55;
  dragon.root.scale.setScalar(1.45);
  scene.add(dragon.root);
  scene.add(smoke.points, sparks.points);

  // Coins: a pool for the rain, plus the dragon's hoard lying about.
  let clinks = 0;
  const coins = new Coins(tier === "low" ? 36 : tier === "mid" ? 64 : 110, {
    hit(coin, speed) {
      if (clinks > 0) return;
      clinks = 0.05;
      emit("sound", ["clink", coin.metal, Math.min(1, speed / 9)]);
    },
  });
  coins.bounds = (coin) => {
    if (coin.p.z < -10) coin.p.z = -10;
    if (Math.abs(coin.p.x) > 8) coin.p.x = Math.sign(coin.p.x) * 8;
  };
  scene.add(coins.root);
  const hoard: Metal[] = ["gold", "gold", "gold", "silver", "bronze"];
  for (let i = 0; i < (tier === "low" ? 18 : 34); i++) {
    const a = rand(Math.PI * 2);
    const r = rand(1.5, 2.9);
    coins.place(hoard[i % hoard.length], [3.5 + Math.cos(a) * r, 0.04 + (r < 2 ? rand(0, 0.3) : 0), -5.4 + Math.sin(a) * r * 0.8], r < 2 ? 0.5 : 0.05);
  }

  // Owls: two on a perch, one on the wing with the post.
  const perch = group(scene, [-4.4, 4.6, -6.5]);
  part(perch, tube(10), gold, [0, 0, 0], [0.05, 2.4, 0.05], [0, 0, Math.PI / 2]);
  for (const x of [-1.1, 1.1]) part(perch, tube(6), gold, [x, 1.6, 0], [0.02, 3.2, 0.02]);
  const owls = [makeOwl("#fff3d6", "#b79cff"), makeOwl("#ffd9a0", "#ff9a5c"), makeOwl("#e9fff3", "#58d6a0")];
  owls[0].root.position.set(-0.55, 0.05, 0);
  owls[1].root.position.set(0.55, 0.05, 0);
  owls[0].letter.visible = owls[1].letter.visible = false;
  perch.add(owls[0].root, owls[1].root);
  owls[2].flying = true;
  scene.add(owls[2].root);

  // Chandelier and floating candles.
  const chandelier = group(scene, [0.6, 6.4, -4.5]);
  part(chandelier, ring(0.06), gold, [0, 0, 0], 1.5, [Math.PI / 2, 0, 0]);
  part(chandelier, tube(6), gold, [0, 2.5, 0], [0.03, 5, 0.03]);
  const flames: THREE.Sprite[] = [];
  const candle = (parent: THREE.Object3D, at: [number, number, number], size = 1) => {
    const root = group(parent, at);
    part(root, tube(10), cream, [0, 0.16 * size, 0], [0.06 * size, 0.32 * size, 0.06 * size]);
    part(root, cone(8), clay("#ffb02e", { emissive: "#ffb02e", glow: 2 }), [0, 0.4 * size, 0], [0.04 * size, 0.14 * size, 0.04 * size]);
    flames.push(glow(root, "#ffcf70", 0.9 * size, [0, 0.42 * size, 0], 0.9));
    return root;
  };
  for (let i = 0; i < 8; i++) candle(chandelier, [Math.cos((i / 8) * Math.PI * 2) * 1.5, 0.02, Math.sin((i / 8) * Math.PI * 2) * 1.5]);
  const floating = [[-3.4, 3.1, -1.5], [2.2, 3.7, -2.2], [5, 4.3, -6], [-5.2, 5.2, -4], [0.9, 4.6, -7.5], [-0.6, 3.4, 0.2], [4.6, 2.9, -1]].slice(0, tier === "low" ? 4 : 7).map((at) => candle(scene, at as [number, number, number], 1.5));

  const confetti = new Confetti(tier === "low" ? 60 : 160);
  fuse(scene);
  scene.add(confetti.mesh);

  // --- behaviour ---
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const pointer = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  let scroll = 0;
  let distance = 12;
  let focusY = 2.2;
  let portrait = false;
  let greeted = false;
  let owlT = 0;

  const rain = (x: number, z: number, n: number, mix = true) => {
    for (let i = 0; i < n; i++) {
      const kind: Metal = !mix ? "gold" : i % 5 === 3 ? "silver" : i % 5 === 4 ? "bronze" : "gold";
      coins.add(kind, [x + rand(-0.7, 0.7), rand(5, 8.5), z + rand(-0.7, 0.7)], [rand(-1, 1), rand(-2, 0), rand(-1, 1)], 1.15);
    }
  };
  const near = (object: THREE.Object3D, x: number, y: number, lift: number, reach: number) => {
    object.getWorldPosition(tmp);
    tmp.y += lift;
    tmp.project(camera);
    return Math.hypot((tmp.x - x) * camera.aspect, tmp.y - y) < reach;
  };

  if (reduced) for (let i = 0; i < 16; i++) coins.place(i % 4 === 3 ? "silver" : "gold", [rand(-4, 2), 0.04, rand(-1.5, 2)], 0.02, 1.15);

  return {
    scene,
    camera,
    resize(w, h) {
      const aspect = w / h;
      portrait = aspect < 0.95;
      // Wide screens see the whole hall; tall ones close in on the goblin and the dragon.
      distance = frame(camera, portrait ? 6.9 : 12.5, portrait ? 6 : 7.4, aspect) + 3;
      focusY = portrait ? 2.2 : 3.1;
      sparks.fit(camera, ctx.renderer);
      smoke.fit(camera, ctx.renderer);
    },
    scroll(progress) {
      scroll = progress;
    },
    pointer(kind, x, y) {
      pointer.x = x;
      pointer.y = y;
      if (kind !== "tap") return;
      if (near(goblin.head, x, y, 0, 0.22)) {
        goblin.wave(2.2);
        goblin.talk(1.4);
        goblin.hop(3);
        emit("goblin");
        emit("sound", ["ding"]);
        return;
      }
      if (near(dragon.head, x, y, 0, 0.26) || near(dragon.root, x, y, 0.9, 0.26)) {
        const pokes = dragon.poke();
        emit("dragon", pokes);
        emit("sound", [pokes >= 2 ? "whoosh" : "grunt"]);
        return;
      }
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      if (!ray.ray.intersectPlane(ground, hit)) hit.set(0, 0, -2);
      hit.x = Math.max(-6, Math.min(6, hit.x));
      hit.z = Math.max(-8, Math.min(3, hit.z));
      rain(hit.x, hit.z, tier === "low" ? 7 : 12);
      sparks.burst(tier === "low" ? 14 : 30, { x: hit.x, y: 2.5, z: hit.z }, ["#ffe9a8", "#ffc93c", "#7af0b0", "#ffffff"], { speed: 3.4, life: 1.1, size: 0.5, gravity: -1.5 });
      goblin.cheer(1.1);
      owls[Math.random() < 0.5 ? 0 : 1].hoot();
      emit("rain");
    },
    on(name, detail) {
      if (name === "sparkle") {
        goblin.cheer(1.3);
        goblin.head.getWorldPosition(tmp);
        sparks.burst(40, tmp, ["#7af0b0", "#ffc93c", "#ffffff"], { speed: 4, life: 1.2, size: 0.55, gravity: -1 });
        confetti.burst(tier === "low" ? 30 : 70, { x: tmp.x, y: tmp.y + 0.5, z: tmp.z + 1 }, PARTY, 6);
      }
      if (name === "rain") rain(rand(-3, 3), rand(-2, 1.5), Number(detail) || 10);
      if (name === "wave") goblin.wave(2.4);
    },
    update(dt, t) {
      if (!greeted && t > 0.6) {
        greeted = true;
        goblin.wave(2.6);
        if (!reduced) rain(-0.4, 0.6, tier === "low" ? 8 : 16);
      }
      clinks = Math.max(0, clinks - dt);
      look.x = damp(look.x, pointer.x, 3, dt || 1);
      look.y = damp(look.y, pointer.y, 3, dt || 1);

      // The camera drifts with the pointer and walks into the hall as the page scrolls.
      const walk = scroll * 4.5;
      camera.position.set((portrait ? 0.9 : 0.7) + look.x * 1.3, 2.9 + look.y * 0.5 + scroll * 1.2, -3 + distance - walk);
      camera.lookAt((portrait ? 0.9 : 0.8) + look.x * 0.3, focusY + scroll * 0.6, -4);

      goblin.look(look.x * 1.2 + 0.25, look.y * 0.8);
      goblin.update(dt, t);
      goblin.root.position.y += goblinBase;
      dragon.update(dt, t);
      for (const owl of owls) owl.update(dt, t);

      // The post owl flies a lazy figure of eight through the hall.
      owlT += dt * 0.42;
      const o = owls[2].root;
      const x = Math.sin(owlT) * 5.2;
      const z = -4 + Math.sin(owlT * 2) * 2.6;
      o.position.set(x, 4.5 + Math.sin(owlT * 3) * 0.5, z);
      o.rotation.y = Math.atan2(Math.cos(owlT) * 5.2, Math.cos(owlT * 2) * 5.2);
      o.rotation.z = -Math.cos(owlT) * 0.35;

      wheel.rotation.z = t * 0.25 + scroll * 4;
      bell.rotation.z = Math.sin(t * 9) * Math.max(0, 0.12 - (t % 6) * 0.12);
      for (let i = 0; i < banners.length; i++) banners[i].rotation.x = Math.sin(t * 1.3 + i * 2) * 0.05;
      for (let i = 0; i < floating.length; i++) floating[i].position.y += Math.sin(t * 1.2 + i * 1.7) * 0.0025 * (dt > 0 ? 1 : 0);
      for (let i = 0; i < flames.length; i++) flames[i].material.opacity = 0.75 + Math.sin(t * 11 + i * 2.3) * 0.12 + Math.sin(t * 23 + i) * 0.06;
      if (dt > 0 && Math.random() < (tier === "low" ? 0.08 : 0.25)) sparks.add({ x: rand(-6, 6), y: rand(0.5, 6), z: rand(-9, 2), vy: rand(0.1, 0.4), life: rand(1.2, 2.4), size: rand(0.12, 0.3), colour: Math.random() < 0.5 ? "#ffe9a8" : "#b8ffd9" });

      coins.update(dt);
      sparks.update(dt);
      smoke.update(dt);
      confetti.update(dt, t);
    },
    dispose() {
      scrap(scene);
    },
  };
}
