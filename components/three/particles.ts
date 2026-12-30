/** Particle systems: glowing sparks and smoke as points, confetti as tumbling cards. */
import * as THREE from "three";
import { rand } from "./kit";

type Mote = { life: number; span: number; vx: number; vy: number; vz: number; size: number; gravity: number; drag: number; grow: number };
export type Spawn = { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; life?: number; size?: number; colour?: THREE.ColorRepresentation; gravity?: number; drag?: number; grow?: number };

const VERTEX = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColour;
uniform float uPixels; varying float vAlpha; varying vec3 vColour;
void main() { vAlpha = aAlpha; vColour = aColour;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPixels / max(0.1, -view.z);
  gl_Position = projectionMatrix * view; }`;
const SOFT = `
varying float vAlpha; varying vec3 vColour;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.25, d) * vAlpha; if (a < 0.01) discard; gl_FragColor = vec4(vColour, a); }`;
const STAR = `
varying float vAlpha; varying vec3 vColour;
void main() { vec2 p = abs(gl_PointCoord - 0.5) * 2.0; float cross = max(0.0, 1.0 - (p.x * 9.0 * p.y + p.x + p.y) ); float core = smoothstep(0.5, 0.0, length(p));
  float a = clamp(cross * cross * 1.6 + core, 0.0, 1.0) * vAlpha; if (a < 0.01) discard; gl_FragColor = vec4(vColour, a); }`;

/** A pool of points. `kind` "spark" glows and adds light; "puff" is soft and sits in the air like smoke. */
export class Motes {
  readonly points: THREE.Points;
  private motes: Mote[] = [];
  private next = 0;
  private position: Float32Array;
  private colour: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private uniforms = { uPixels: { value: 600 } };
  private live = 0;

  constructor(
    private count: number,
    kind: "spark" | "puff" = "spark",
  ) {
    this.position = new Float32Array(count * 3);
    this.colour = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.alpha = new Float32Array(count);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(this.position, 3));
    geometry.setAttribute("aColour", new THREE.BufferAttribute(this.colour, 3));
    geometry.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1));
    geometry.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1));
    for (let i = 0; i < count; i++) this.motes.push({ life: 0, span: 1, vx: 0, vy: 0, vz: 0, size: 0, gravity: 0, drag: 0, grow: 0 });
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: kind === "spark" ? STAR : SOFT,
      transparent: true,
      depthWrite: false,
      blending: kind === "spark" ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  /** Call on resize so sizes stay in world units. */
  fit(camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer) {
    this.uniforms.uPixels.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  }

  private tint = new THREE.Color();
  add(s: Spawn) {
    const i = this.next;
    this.next = (this.next + 1) % this.count;
    const m = this.motes[i];
    m.life = m.span = s.life ?? 1;
    m.vx = s.vx ?? 0;
    m.vy = s.vy ?? 0;
    m.vz = s.vz ?? 0;
    m.size = s.size ?? 0.15;
    m.gravity = s.gravity ?? 0;
    m.drag = s.drag ?? 0;
    m.grow = s.grow ?? 0;
    this.position.set([s.x, s.y, s.z], i * 3);
    this.tint.set(s.colour ?? "#ffffff");
    this.colour.set([this.tint.r, this.tint.g, this.tint.b], i * 3);
    this.live = Math.max(this.live, 1);
  }

  /** A puff of `n` motes flying outward from a point. */
  burst(n: number, at: THREE.Vector3 | { x: number; y: number; z: number }, colours: THREE.ColorRepresentation[], o: { speed?: number; up?: number; life?: number; size?: number; gravity?: number; drag?: number; grow?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const a = rand(Math.PI * 2);
      const b = rand(-0.4, 1) * Math.PI * 0.5;
      const speed = (o.speed ?? 2) * rand(0.35, 1);
      this.add({
        x: at.x,
        y: at.y,
        z: at.z,
        vx: Math.cos(a) * Math.cos(b) * speed,
        vy: Math.sin(b) * speed + (o.up ?? 0),
        vz: Math.sin(a) * Math.cos(b) * speed,
        life: (o.life ?? 0.9) * rand(0.6, 1),
        size: (o.size ?? 0.2) * rand(0.5, 1),
        colour: colours[(Math.random() * colours.length) | 0],
        gravity: o.gravity ?? -2,
        drag: o.drag ?? 1.2,
        grow: o.grow ?? 0,
      });
    }
  }

  update(dt: number) {
    if (!this.live) return;
    let any = 0;
    for (let i = 0; i < this.count; i++) {
      const m = this.motes[i];
      if (m.life <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      m.life -= dt;
      any = 1;
      const slow = Math.exp(-m.drag * dt);
      m.vx *= slow;
      m.vy = m.vy * slow + m.gravity * dt;
      m.vz *= slow;
      this.position[i * 3] += m.vx * dt;
      this.position[i * 3 + 1] += m.vy * dt;
      this.position[i * 3 + 2] += m.vz * dt;
      const age = 1 - Math.max(0, m.life) / m.span;
      this.alpha[i] = Math.min(1, age * 8) * (1 - age * age);
      this.size[i] = m.size * (1 + m.grow * age);
    }
    this.live = any;
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.aColour.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = true;
  }
}

type Card = { life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; rz: number; sx: number; sy: number; sz: number; wobble: number };

/** Paper confetti: flat cards that tumble, flutter and drift down. */
export class Confetti {
  readonly mesh: THREE.InstancedMesh;
  private cards: Card[] = [];
  private next = 0;
  private live = false;
  private dummy = new THREE.Object3D();
  private tint = new THREE.Color();

  constructor(
    private count: number,
    private floor = 0,
  ) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.09), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), count);
    this.mesh.frustumCulled = false;
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < count; i++) {
      this.cards.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, sz: 0, wobble: 0 });
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tint.set("#ffffff"));
    }
  }

  burst(n: number, at: { x: number; y: number; z: number }, colours: string[], power = 5) {
    for (let i = 0; i < n; i++) {
      const c = this.cards[this.next];
      const a = rand(Math.PI * 2);
      const out = rand(0.2, 1) * power * 0.55;
      Object.assign(c, { life: rand(2.2, 3.6), x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * out, vy: rand(0.5, 1) * power, vz: Math.sin(a) * out * 0.6, rx: rand(6), ry: rand(6), rz: rand(6), sx: rand(-9, 9), sy: rand(-9, 9), sz: rand(-9, 9), wobble: rand(6) });
      this.mesh.setColorAt(this.next, this.tint.set(colours[(Math.random() * colours.length) | 0]));
      this.next = (this.next + 1) % this.count;
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.live = true;
  }

  update(dt: number, t: number) {
    if (!this.live) return;
    let any = false;
    const d = this.dummy;
    for (let i = 0; i < this.count; i++) {
      const c = this.cards[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      any = true;
      const slow = Math.exp(-1.6 * dt);
      c.vx = c.vx * slow + Math.sin(t * 3 + c.wobble) * 1.4 * dt;
      c.vy = Math.max(-1.5, c.vy * slow - 5.2 * dt);
      c.vz *= slow;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < this.floor + 0.02) {
        c.y = this.floor + 0.02;
        c.vx = c.vz = c.sx = c.sy = c.sz = 0;
        c.rx = -Math.PI / 2;
        c.ry = 0;
      }
      c.rx += c.sx * dt;
      c.ry += c.sy * dt;
      c.rz += c.sz * dt;
      d.position.set(c.x, c.y, c.z);
      d.rotation.set(c.rx, c.ry, c.rz);
      d.scale.setScalar(c.life <= 0 ? 0 : Math.min(1, c.life * 2.5));
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.live = any;
  }
}

export const PARTY = ["#ffc93c", "#18c46e", "#7af0b0", "#ff6fb5", "#b79cff", "#fff3d6", "#58b8ff"];
