/** The Assay Office: a potions lab. The token goes in the cauldron, eight bottles answer one by one, and the stamp comes down. */
import * as THREE from "three";
import type { Act, Ctx } from "./engine";
import { coinGeometry, coinMaterials } from "./coins";
import { makeOwl } from "./owl";
import { Confetti, Motes, PARTY } from "./particles";
import { ball, blob, C, canvasTexture, clay, cone, frame, fuse, glass, glow, group, Hopper, lathe, lights, live, metal, part, rand, scrap, shadowFloor, Spring, tube } from "./kit";

const MARK: Record<string, string> = { sound: "#22d67a", caution: "#ffb020", fault: "#ff4d4d", noted: "#58b8ff", unknown: "#b9b4c8" };
const STAMP: Record<string, { word: string[]; ink: string }> = {
  "goblin-minted": { word: ["GOBLIN-", "MINTED"], ink: "#0b9a55" },
  tarnished: { word: ["TARNISHED"], ink: "#d97a06" },
  "leprechaun-gold": { word: ["LEPRECHAUN", "GOLD"], ink: "#e02d2d" },
};

function printTexture(verdict: string, score: number) {
  const { word, ink } = STAMP[verdict] ?? STAMP.tarnished;
  return canvasTexture(768, 512, (g) => {
    g.translate(384, 256);
    g.rotate(-0.1);
    g.strokeStyle = ink;
    g.fillStyle = ink;
    g.lineWidth = 16;
    g.beginPath();
    g.roundRect(-340, -200, 680, 400, 46);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(-316, -176, 632, 352, 30);
    g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    const size = word.length > 1 ? 118 : 128;
    g.font = `${size}px "Spicy Rice", Georgia, serif`;
    word.forEach((line, i) => g.fillText(line, 0, (i - (word.length - 1) / 2) * size * 0.98 - 22, 600));
    g.font = '44px "Spicy Rice", Georgia, serif';
    g.fillText(`${score} / 100 MARKS`, 0, 142);
  });
}

export default function potions(ctx: Ctx): Act {
  const { tier, reduced, emit } = ctx;
  const props = ctx.props as { marks: string[]; verdict: string; score: number };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  lights(scene, tier, ctx.env, 7, [-4, 9, 6]);
  shadowFloor(scene, 30, 0.28);

  const gold = metal("#ffc531", 0.26);
  const iron = clay("#3a2466", { rough: 0.35, rim: 0.5, rimColour: "#b79cff" });
  const cream = clay(C.cream, { rough: 0.6 });
  const wood = clay("#c9793a", { rough: 0.7, rim: 0.25 });

  // Cauldron over a green fire.
  const pot = group(scene, [0, 0, 0.3]);
  part(pot, lathe([[0, 0.25], [0.7, 0.3], [1.2, 0.75], [1.3, 1.25], [1.12, 1.7], [1.2, 1.82], [1.02, 1.82], [0.98, 1.72]], 36), iron);
  part(pot, new THREE.TorusGeometry(1.13, 0.1, 10, 36), gold, [0, 1.8, 0], 1, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) part(pot, cone(10), iron, [Math.cos(i * 2.094 + 0.5) * 0.85, 0.2, Math.sin(i * 2.094 + 0.5) * 0.85], [0.16, 0.5, 0.16], [Math.PI, 0, 0]);
  for (const side of [-1, 1]) part(pot, new THREE.TorusGeometry(0.2, 0.05, 8, 16), gold, [side * 1.32, 1.4, 0], 1, [0, 0, 0]);
  const brewMaterial = clay("#8a7cff", { rough: 0.25, emissive: "#8a7cff", glow: 0.55 });
  const brew = live(part(pot, new THREE.CylinderGeometry(1.02, 1.02, 0.08, 32), brewMaterial, [0, 1.66, 0]));
  const bubbles = Array.from({ length: tier === "low" ? 5 : 9 }, () => {
    const b = live(part(pot, ball(12), brewMaterial, [0, 1.7, 0], 0.01));
    b.castShadow = false;
    return { mesh: b, life: rand(1), span: rand(0.5, 1.2), x: 0, z: 0, size: 0.1 };
  });
  const fire = glow(pot, "#3dff9a", 2.6, [0, 0.25, 0.4], 0.8);
  const potGlow = glow(pot, "#8a7cff", 4.2, [0, 2.1, 0], 0.4);
  blob(scene, 2, [0, 0.02, 0.5], 0.45);

  // Eight bottles on a curved shelf behind.
  const shelf = group(scene, [0, 0, -1.5]);
  part(shelf, new THREE.BoxGeometry(6.6, 0.16, 0.9), wood, [0, 2.55, 0]);
  for (const x of [-3.1, 3.1]) part(shelf, new THREE.BoxGeometry(0.18, 2.6, 0.8), wood, [x, 1.3, 0]);
  part(shelf, new THREE.BoxGeometry(6.6, 0.12, 0.2), gold, [0, 2.48, 0.42]);
  const shapes = [
    lathe([[0, 0], [0.3, 0], [0.36, 0.12], [0.36, 0.42], [0.14, 0.62], [0.12, 0.85], [0.16, 0.88], [0, 0.88]], 16),
    lathe([[0, 0], [0.34, 0.02], [0.4, 0.3], [0.3, 0.52], [0.12, 0.62], [0.11, 0.86], [0.15, 0.9], [0, 0.9]], 16),
    lathe([[0, 0], [0.2, 0], [0.22, 0.6], [0.12, 0.72], [0.11, 0.9], [0.15, 0.93], [0, 0.93]], 16),
  ];
  const fills = [
    lathe([[0, 0.04], [0.28, 0.04], [0.31, 0.14], [0.31, 0.38], [0, 0.38]], 14),
    lathe([[0, 0.05], [0.3, 0.06], [0.35, 0.3], [0.27, 0.46], [0, 0.46]], 14),
    lathe([[0, 0.04], [0.16, 0.04], [0.17, 0.52], [0, 0.52]], 14),
  ];
  const bottles = Array.from({ length: 8 }, (_, i) => {
    const root = group(scene, [(i - 3.5) * 0.78, 2.63, -1.45]);
    const liquid = clay("#a79cc9", { rough: 0.3, emissive: "#a79cc9", glow: 0.1 });
    live(part(root, fills[i % 3], liquid));
    const shell = live(part(root, shapes[i % 3], glass("#ffffff", 0.14)));
    shell.castShadow = false;
    shell.renderOrder = 3;
    const cork = live(part(root, tube(10), wood, [0, 0.95, 0], [0.1, 0.14, 0.1]));
    return { root, liquid, cork, hop: new Hopper(), corkV: 0, corkY: 0.95, popped: false, base: 2.63 };
  });

  // The stamp, and the parchment it lands on.
  const lectern = group(scene, [2.3, 0, 1.3]);
  part(lectern, new THREE.BoxGeometry(0.3, 1.1, 0.3), wood, [0, 0.4, -0.5]);
  part(lectern, new THREE.BoxGeometry(3, 0.14, 2.2), wood, [0, 0.62, 0.02], 1, [0.6, 0, 0]);
  const sheet = group(lectern, [0, 0.72, 0.08]);
  sheet.rotation.x = 0.6;
  lectern.rotation.y = -0.3;
  part(sheet, new THREE.BoxGeometry(2.5, 0.03, 1.7), cream, [0, 0.02, 0]);
  for (const x of [-1.25, 1.25]) part(sheet, tube(12), cream, [x, 0.07, 0], [0.07, 1.7, 0.07], [Math.PI / 2, 0, 0]);
  const print = live(part(sheet, new THREE.PlaneGeometry(2.25, 1.5), new THREE.MeshBasicMaterial({ map: printTexture(props.verdict, props.score), transparent: true, depthWrite: false }), [0, 0.045, 0], 1, [-Math.PI / 2, 0, 0]));
  print.castShadow = false;
  print.visible = false;
  const stamper = group(sheet, [0, 4, 0]);
  part(stamper, new THREE.BoxGeometry(2.3, 0.36, 1.5), clay(C.emerald, { rough: 0.35, rim: 0.4 }), [0, 0.18, 0]);
  part(stamper, new THREE.BoxGeometry(2.4, 0.1, 1.6), gold, [0, 0.4, 0]);
  part(stamper, tube(16), wood, [0, 0.95, 0], [0.22, 1, 0.22]);
  part(stamper, ball(16), clay(C.pink, { rough: 0.3, rim: 0.4 }), [0, 1.55, 0], 0.4);
  stamper.visible = false;

  // The token coin that goes in the pot.
  const token = new THREE.Mesh(coinGeometry(), coinMaterials("gold"));
  token.scale.setScalar(1.9);
  token.castShadow = true;
  token.visible = false;
  scene.add(token);

  fuse(scene);
  const owl = makeOwl("#fff3d6", "#ff9fc4");
  owl.root.position.set(-2.4, 0, 1.4);
  owl.root.rotation.y = 0.6;
  owl.root.scale.setScalar(1.25);
  owl.letter.visible = false;
  scene.add(owl.root);
  blob(scene, 0.9, [-2.4, 0.02, 1.45], 0.35);

  const sparks = new Motes(tier === "low" ? 120 : 300, "spark");
  const steam = new Motes(tier === "low" ? 24 : 60, "puff");
  const confetti = new Confetti(tier === "low" ? 60 : 180);
  scene.add(sparks.points, steam.points, confetti.mesh);

  const tint = new THREE.Color("#8a7cff");
  const tintTo = new THREE.Color("#8a7cff");
  const slam = new Spring(4, 260, 17);
  const jolt = new Spring(0, 300, 12);
  let phase: "wait" | "drop" | "tests" | "stamp" | "done" = "wait";
  let clock = 0;
  let step = 0;
  let stamped = false;
  let puff = 0;
  const base = new THREE.Vector3();
  const drops: { mesh: THREE.Mesh; t: number; from: THREE.Vector3; colour: string }[] = [];

  const answer = (i: number, quiet = false) => {
    const bottle = bottles[i];
    const colour = MARK[props.marks[i]] ?? MARK.unknown;
    bottle.liquid.color.set(colour);
    bottle.liquid.emissive.set(colour);
    bottle.liquid.emissiveIntensity = 0.45;
    bottle.popped = true;
    emit("test", i);
    if (quiet) {
      bottle.cork.visible = false;
      return;
    }
    bottle.hop.hop(3.4);
    bottle.corkV = rand(5, 7);
    bottle.root.getWorldPosition(base);
    sparks.burst(tier === "low" ? 10 : 22, { x: base.x, y: base.y + 1, z: base.z }, [colour, "#ffffff"], { speed: 2.6, up: 1.5, life: 0.9, size: 0.45 });
    const drop = part(scene, ball(8), clay(colour, { emissive: colour, glow: 1.2 }), [base.x, base.y + 1, base.z], 0.11);
    drops.push({ mesh: drop, t: 0, from: base.clone().setY(base.y + 1), colour });
    emit("sound", ["pop", i]);
    if (props.marks[i] === "fault") owl.hoot();
  };
  const finish = () => {
    stamped = true;
    print.visible = true;
    jolt.kick(9);
    const good = props.verdict === "goblin-minted";
    sheet.getWorldPosition(base);
    confetti.burst(tier === "low" ? 50 : good ? 170 : 70, { x: base.x - 0.6, y: 1.2, z: base.z }, good ? PARTY : props.verdict === "tarnished" ? ["#ffb020", "#ffe0a0", "#fff3d6"] : ["#ff4d4d", "#2a1245", "#7af0b0"], 7);
    sparks.burst(40, { x: base.x, y: 0.4, z: base.z }, ["#ffffff", STAMP[props.verdict]?.ink ?? "#fff"], { speed: 4.5, life: 0.8, size: 0.5 });
    emit("stamped");
    emit("sound", ["thud"]);
  };
  const start = () => {
    if (reduced) {
      for (let i = 0; i < 8; i++) answer(i, true);
      tint.set(STAMP[props.verdict]?.ink ?? "#8a7cff");
      tintTo.copy(tint);
      stamper.visible = true;
      slam.at = slam.to = 3.2;
      print.visible = true;
      stamped = true;
      phase = "done";
      emit("stamped");
      return;
    }
    for (const b of bottles) {
      b.popped = false;
      b.cork.visible = true;
      b.corkY = 0.95;
      b.corkV = 0;
      b.liquid.color.set("#a79cc9");
      b.liquid.emissive.set("#a79cc9");
      b.liquid.emissiveIntensity = 0.1;
    }
    print.visible = false;
    stamper.visible = false;
    stamped = false;
    slam.at = slam.to = 4;
    tintTo.set("#8a7cff");
    phase = "drop";
    clock = 0;
    step = 0;
    token.visible = true;
  };

  return {
    scene,
    camera,
    resize(w, h) {
      const aspect = w / h;
      const d = frame(camera, 7.3, 5.6, aspect) + 2.2;
      camera.position.set(0.4, 3.6, d);
      camera.lookAt(0.2, 2.05, 0);
      sparks.fit(camera, ctx.renderer);
      steam.fit(camera, ctx.renderer);
    },
    on(name) {
      if (name === "start" || name === "again") start();
    },
    pointer(kind) {
      if (kind !== "tap") return;
      // Tapping stirs the pot.
      sparks.burst(16, { x: 0, y: 2.2, z: 0.3 }, ["#ffffff", `#${tint.getHexString()}`], { speed: 2.4, up: 2, life: 0.9, size: 0.4 });
      owl.hoot();
      emit("sound", ["sparkle"]);
    },
    update(dt, t) {
      clock += dt;
      if (phase === "drop") {
        const k = Math.min(1, clock / 0.7);
        token.position.set(0, 6.5 - k * k * 4.7, 0.3);
        token.rotation.set(t * 9, t * 4, 0.3);
        if (k >= 1) {
          token.visible = false;
          phase = "tests";
          clock = 0;
          sparks.burst(tier === "low" ? 16 : 40, { x: 0, y: 1.9, z: 0.3 }, ["#ffffff", "#b79cff", "#ffe9a8"], { speed: 3.5, up: 2.5, life: 1, size: 0.5, gravity: -5 });
          emit("sound", ["plop"]);
        }
      } else if (phase === "tests") {
        while (step < 8 && clock > 0.35 + step * 0.4) answer(step++);
        if (step >= 8 && clock > 0.35 + 8 * 0.4 + 0.45) {
          phase = "stamp";
          clock = 0;
          stamper.visible = true;
          slam.to = 0.05;
          tintTo.set(STAMP[props.verdict]?.ink ?? "#8a7cff");
        }
      } else if (phase === "stamp") {
        if (!stamped && slam.at < 0.2) finish();
        if (stamped && clock > 0.7) {
          slam.to = 3.2;
          slam.stiff = 60;
          slam.soft = 12;
          phase = "done";
        }
      }
      slam.step(dt);
      jolt.step(dt);
      stamper.position.y = Math.max(0.05, slam.at);
      stamper.rotation.z = (slam.at - 0.05) * 0.06;
      stamper.position.z = Math.max(0, slam.at - 0.3) * -0.55;

      // Drops arc from each bottle into the pot and turn the brew.
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.t += dt * 2.6;
        const k = Math.min(1, d.t);
        d.mesh.position.set(d.from.x * (1 - k), d.from.y + Math.sin(k * Math.PI) * 1.1 - k * (d.from.y - 1.9), d.from.z + (0.3 - d.from.z) * k);
        if (k >= 1) {
          tintTo.lerp(new THREE.Color(d.colour), 0.3);
          scene.remove(d.mesh);
          drops.splice(i, 1);
          sparks.burst(6, { x: 0, y: 1.9, z: 0.3 }, [d.colour], { speed: 1.5, up: 1.5, life: 0.6, size: 0.35 });
        }
      }
      tint.lerp(tintTo, 1 - Math.exp(-4 * (dt || 1)));
      brewMaterial.color.copy(tint);
      brewMaterial.emissive.copy(tint);
      potGlow.material.color.copy(tint);
      brew.position.y = 1.66 + Math.sin(t * 3) * 0.012;
      for (const b of bubbles) {
        b.life += dt / b.span;
        if (b.life >= 1) {
          if (dt > 0 && b.size > 0.12) sparks.burst(3, { x: b.x, y: 1.85, z: b.z + 0.3 }, [`#${tint.getHexString()}`, "#ffffff"], { speed: 1.2, up: 1, life: 0.5, size: 0.25 });
          b.life = 0;
          b.span = rand(0.45, 1.3);
          const a = rand(Math.PI * 2);
          const r = rand(0, 0.8);
          b.x = Math.cos(a) * r;
          b.z = Math.sin(a) * r;
          b.size = rand(0.07, 0.2);
        }
        b.mesh.position.set(b.x, 1.7, b.z);
        b.mesh.scale.setScalar(Math.max(0.001, b.size * Math.sin(b.life * Math.PI * 0.5)));
      }
      puff -= dt;
      if (puff <= 0 && dt > 0) {
        puff = tier === "low" ? 0.3 : 0.14;
        steam.add({ x: rand(-0.6, 0.6), y: 1.9, z: 0.3 + rand(-0.5, 0.5), vx: rand(-0.15, 0.15), vy: rand(0.6, 1.1), life: rand(1.4, 2.2), size: rand(0.5, 0.9), colour: tint.clone().lerp(new THREE.Color("#ffffff"), 0.55), drag: 0.5, grow: 1.6 });
      }
      fire.material.opacity = 0.65 + Math.sin(t * 13) * 0.12 + Math.sin(t * 29) * 0.06;
      fire.scale.setScalar(2.5 + Math.sin(t * 9) * 0.2);

      for (const b of bottles) {
        b.hop.step(dt);
        b.hop.apply(b.root);
        b.root.position.y = b.base + b.hop.y;
        if (b.popped && b.cork.visible) {
          b.corkV -= 14 * dt;
          b.corkY += b.corkV * dt;
          b.cork.position.y = b.corkY;
          b.cork.rotation.z += dt * 9;
          if (b.corkY < -3) b.cork.visible = false;
        }
      }
      camera.position.x = 0.5 + jolt.at * 0.05;
      owl.update(dt, t);
      sparks.update(dt);
      steam.update(dt);
      confetti.update(dt, t);
    },
    dispose() {
      scrap(scene);
    },
  };
}
