/** The green-flame whoosh between pages: a rush down a chimney of emerald fire, with the post owl leading the way. */
import * as THREE from "three";
import type { Act, Ctx } from "./engine";
import { Coins } from "./coins";
import { makeOwl } from "./owl";
import { Motes } from "./particles";
import { damp, metal, rand, scrap } from "./kit";

const FLAME = `
uniform float uTime; uniform float uFlash; varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 p = vec2(vUv.x * 10.0, vUv.y * 5.0 + uTime * 3.2);
  float n = noise(p) * 0.6 + noise(p * 2.3 + 4.0) * 0.3 + noise(p * 5.0) * 0.1;
  float tongues = smoothstep(0.35, 0.8, n + sin(vUv.x * 62.83 + uTime * 2.0) * 0.08);
  vec3 deep = vec3(0.02, 0.22, 0.13), mid = vec3(0.09, 0.77, 0.43), hot = vec3(0.72, 1.0, 0.76), gold = vec3(1.0, 0.86, 0.35);
  vec3 c = mix(deep, mid, smoothstep(0.2, 0.6, n));
  c = mix(c, hot, tongues);
  c = mix(c, gold, smoothstep(0.82, 1.0, n) * 0.8);
  c += uFlash * vec3(0.8, 1.0, 0.85);
  gl_FragColor = vec4(c, 1.0);
}`;

export default function whoosh(ctx: Ctx): Act {
  const { tier, emit } = ctx;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#07351f");
  scene.environment = ctx.env;
  scene.add(new THREE.HemisphereLight("#d9ffe8", "#0b8a4c", 1.6));
  const light = new THREE.DirectionalLight("#fff3c0", 2);
  light.position.set(1, 2, 3);
  scene.add(light);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 120);

  const uniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };
  const chimney = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.2, 90, 40, 1, true),
    new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: FLAME, toneMapped: false }),
  );
  chimney.rotation.x = Math.PI / 2;
  chimney.position.z = -40;
  scene.add(chimney);

  const gold = metal("#ffc531", 0.3);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(3.7, 0.16, 8, 40), gold);
    hoop.position.z = -i * 8;
    scene.add(hoop);
    rings.push(hoop);
  }

  const sparks = new Motes(tier === "low" ? 160 : 420, "spark");
  scene.add(sparks.points);
  const coins = new Coins(tier === "low" ? 12 : 26);
  coins.gravity = 0;
  coins.floor = -100;
  scene.add(coins.root);

  const owl = makeOwl("#fff3d6", "#7af0b0");
  owl.flying = true;
  owl.root.rotation.y = Math.PI;
  owl.root.scale.setScalar(1.3);
  scene.add(owl.root);

  let speed = 26;
  let arrived = 0;
  let done = false;
  let next = 0;

  return {
    scene,
    camera,
    resize() {
      sparks.fit(camera, ctx.renderer);
    },
    on(name) {
      if (name === "arrive" && !arrived) arrived = 0.0001;
    },
    update(dt, t) {
      uniforms.uTime.value += dt * (1 + speed / 26);
      speed = damp(speed, arrived ? 70 : 30, 3, dt || 1);
      if (arrived) {
        arrived += dt;
        uniforms.uFlash.value = Math.min(1, arrived / 0.4) ** 2;
        if (arrived > 0.42 && !done) {
          done = true;
          emit("done");
        }
      }
      for (const hoop of rings) {
        hoop.position.z += speed * dt;
        hoop.rotation.z += dt * 0.6;
        if (hoop.position.z > 3) hoop.position.z -= 80;
      }
      next -= dt;
      if (next <= 0 && dt > 0) {
        next = 0.07;
        coins.add(Math.random() < 0.7 ? "gold" : "silver", [rand(-2.6, 2.6), rand(-2.6, 2.6), -50], [0, 0, speed * 1.6], 1.4);
      }
      if (dt > 0) for (let i = 0; i < (tier === "low" ? 3 : 8); i++) {
        const a = rand(Math.PI * 2);
        const r = rand(1.2, 3.8);
        sparks.add({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -45, vz: speed * rand(1.2, 2.2), life: 1.4, size: rand(0.3, 0.9), colour: Math.random() < 0.6 ? "#b8ffd9" : "#ffe9a8" });
      }
      coins.update(dt);
      sparks.update(dt);
      owl.update(dt, t);
      owl.root.position.set(Math.sin(t * 2.2) * 0.9, -0.9 + Math.sin(t * 3.1) * 0.35, -7.5 - (arrived ? arrived * 30 : 0));
      owl.root.rotation.z = Math.sin(t * 2.2) * -0.3;
      camera.fov = damp(camera.fov, arrived ? 104 : 82, 4, dt || 1);
      camera.rotation.set(Math.sin(t * 5) * 0.012, Math.sin(t * 3.4) * 0.02, Math.sin(t * 1.7) * 0.16 + t * 0.25);
      camera.updateProjectionMatrix();
    },
    dispose() {
      scrap(scene);
    },
  };
}
