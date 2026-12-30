/**
 * Coins as physics objects. Each is a rigid disc with its own spin; they bounce, roll flat and pile up.
 * All coins of one metal are drawn in a single call.
 */
import * as THREE from "three";
import { canvasTexture, metal, METALS, rand, type Metal } from "./kit";

export const COIN_R = 0.3;
const COIN_H = 0.07;
const ORDER: Metal[] = ["gold", "silver", "bronze"];

export type Coin = {
  metal: Metal;
  slot: number;
  live: boolean;
  asleep: boolean;
  rest: number;
  age: number;
  size: number;
  p: THREE.Vector3;
  v: THREE.Vector3;
  q: THREE.Quaternion;
  w: THREE.Vector3;
  /** Free for the scene to use: which pan it fell in, whether it has been counted. */
  tag: number;
};

export type CoinEvents = { hit?(coin: Coin, speed: number): void; settle?(coin: Coin): void };

let faceBump: THREE.Texture | undefined;
let edgeBump: THREE.Texture | undefined;
function reliefs() {
  faceBump ??= canvasTexture(
    256,
    256,
    (g) => {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "#f4f4f4";
      g.lineWidth = 16;
      g.beginPath();
      g.arc(128, 128, 112, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#b8b8b8";
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        g.beginPath();
        g.arc(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.font = '150px "Spicy Rice", Georgia, serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#ffffff";
      g.fillText("G", 128, 138);
    },
    false,
  );
  edgeBump ??= canvasTexture(
    64,
    8,
    (g) => {
      for (let x = 0; x < 64; x += 4) {
        g.fillStyle = x % 8 ? "#606060" : "#c0c0c0";
        g.fillRect(x, 0, 4, 8);
      }
    },
    false,
  );
  edgeBump.wrapS = THREE.RepeatWrapping;
  edgeBump.repeat.set(10, 1);
  return [faceBump, edgeBump] as const;
}

/** One coin's look, for scenes that want a single hero coin outside the pool. */
export function coinMaterials(kind: Metal) {
  const [face, edge] = reliefs();
  const side = metal(METALS[kind], 0.3);
  side.bumpMap = edge;
  side.bumpScale = 1.2;
  const top = metal(METALS[kind], 0.24);
  top.bumpMap = face;
  top.bumpScale = 2.4;
  return [side, top, top];
}
export const coinGeometry = () => new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_H, 28);

const UP = new THREE.Vector3(0, 1, 0);
const n = new THREE.Vector3();
const axis = new THREE.Vector3();
const spin = new THREE.Quaternion();
const push = new THREE.Vector3();
const m4 = new THREE.Matrix4();
const s3 = new THREE.Vector3();
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

export class Coins {
  readonly root = new THREE.Group();
  readonly coins: Coin[] = [];
  floor = 0;
  gravity = -18;
  /** Scene-specific walls, bowls and trays: move the coin back inside and fix its velocity. */
  bounds?: (coin: Coin) => void;
  /** A floor that differs from place to place: a dish, a tray, a tabletop. */
  floorAt?: (coin: Coin) => number;
  private meshes = {} as Record<Metal, THREE.InstancedMesh>;
  private used = { gold: 0, silver: 0, bronze: 0 };

  constructor(
    private max: number,
    private events: CoinEvents = {},
  ) {
    const geometry = coinGeometry();
    for (const kind of ORDER) {
      const mesh = new THREE.InstancedMesh(geometry, coinMaterials(kind), max);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.meshes[kind] = mesh;
      this.root.add(mesh);
    }
  }

  get count() {
    return this.coins.length;
  }

  /** Drops a coin in. When the pool is full the oldest coin of that metal is reused. */
  add(kind: Metal, p: THREE.Vector3 | [number, number, number], v: THREE.Vector3 | [number, number, number] = [0, 0, 0], size = 1): Coin {
    const at = Array.isArray(p) ? new THREE.Vector3(...p) : p.clone();
    const go = Array.isArray(v) ? new THREE.Vector3(...v) : v.clone();
    let coin: Coin | undefined;
    if (this.used[kind] >= this.max) coin = this.coins.filter((c) => c.metal === kind).sort((a, b) => b.age - a.age)[0];
    if (!coin) {
      coin = { metal: kind, slot: this.used[kind]++, live: true, asleep: false, rest: 0, age: 0, size, p: at, v: go, q: new THREE.Quaternion(), w: new THREE.Vector3(), tag: 0 };
      this.coins.push(coin);
      this.meshes[kind].count = this.used[kind];
    }
    coin.p.copy(at);
    coin.v.copy(go);
    coin.size = size;
    coin.q.setFromEuler(new THREE.Euler(rand(6), rand(6), rand(6)));
    coin.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    coin.live = true;
    coin.asleep = false;
    coin.rest = coin.age = coin.tag = 0;
    return coin;
  }

  /** Lays a coin down flat and still, for piles that are simply there when the scene opens. */
  place(kind: Metal, at: [number, number, number], tilt = 0, size = 1) {
    const coin = this.add(kind, at, [0, 0, 0], size);
    coin.q.setFromEuler(new THREE.Euler(rand(-tilt, tilt), rand(6), rand(-tilt, tilt)));
    coin.w.set(0, 0, 0);
    coin.asleep = true;
    return coin;
  }

  clear() {
    this.coins.length = 0;
    for (const kind of ORDER) {
      this.used[kind] = 0;
      this.meshes[kind].count = 0;
    }
  }

  wake() {
    for (const coin of this.coins) {
      coin.asleep = false;
      coin.rest = 0;
    }
  }

  update(dt: number) {
    const coins = this.coins;
    if (dt > 0) {
      const steps = dt > 0.022 ? 2 : 1;
      const h = dt / steps;
      for (let s = 0; s < steps; s++) this.step(h);
    }
    for (const coin of coins) {
      const mesh = this.meshes[coin.metal];
      if (!coin.live) {
        mesh.setMatrixAt(coin.slot, HIDE);
        continue;
      }
      m4.compose(coin.p, coin.q, s3.setScalar(coin.size));
      mesh.setMatrixAt(coin.slot, m4);
    }
    for (const kind of ORDER) this.meshes[kind].instanceMatrix.needsUpdate = true;
  }

  private step(h: number) {
    const coins = this.coins;
    for (const c of coins) {
      if (!c.live || c.asleep) continue;
      c.age += h;
      c.v.y += this.gravity * h;
      c.p.addScaledVector(c.v, h);

      const speed = c.w.length();
      if (speed > 0.0001) {
        spin.setFromAxisAngle(axis.copy(c.w).divideScalar(speed), speed * h);
        c.q.premultiply(spin).normalize();
      }

      // How far the coin's lowest point sits below its centre, given how it is tilted.
      n.copy(UP).applyQuaternion(c.q);
      const flat = Math.abs(n.y);
      const reach = (COIN_R * Math.sqrt(Math.max(0, 1 - flat * flat)) + (COIN_H / 2) * flat) * c.size;
      const under = (this.floorAt ? this.floorAt(c) : this.floor) + reach - c.p.y;
      if (under > 0) {
        c.p.y += under;
        if (c.v.y < 0) {
          const impact = -c.v.y;
          c.v.y = impact > 1.2 ? impact * 0.34 : 0;
          if (impact > 1.6) this.events.hit?.(c, impact);
        }
        const grip = Math.exp(-7 * h);
        c.v.x *= grip;
        c.v.z *= grip;
        // On the ground a coin falls onto one face: twist it toward flat and bleed off the spin.
        axis.crossVectors(n, UP).multiplyScalar(n.y >= 0 ? 1 : -1);
        c.w.multiplyScalar(Math.exp(-5 * h)).addScaledVector(axis, 46 * h);
        if (flat > 0.985) c.w.multiplyScalar(Math.exp(-14 * h));
      } else {
        c.w.multiplyScalar(Math.exp(-0.4 * h));
      }
      this.bounds?.(c);
    }

    // Coins shoulder each other apart, so they heap instead of sinking into one another.
    const reachXZ = COIN_R * 1.2;
    for (let i = 0; i < coins.length; i++) {
      const a = coins[i];
      if (!a.live) continue;
      for (let j = i + 1; j < coins.length; j++) {
        const b = coins[j];
        if (!b.live || (a.asleep && b.asleep)) continue;
        push.subVectors(b.p, a.p);
        const dy = push.y;
        if (Math.abs(dy) > COIN_H * 2.6) continue;
        const min = reachXZ * (a.size + b.size) * 0.5;
        const flatDistance = Math.hypot(push.x, push.z);
        if (flatDistance >= min) continue;
        // Overlapping in plan: the upper coin rides up, and both slide a little apart.
        const overlap = min - flatDistance;
        const upper = dy >= 0 ? b : a;
        const lower = dy >= 0 ? a : b;
        const lift = COIN_H * 0.92 * ((a.size + b.size) / 2) - Math.abs(dy);
        if (lift > 0) {
          if (!upper.asleep) {
            upper.p.y += lift * 0.5;
            if (upper.v.y < 0) upper.v.y *= 0.3;
          }
          const k = flatDistance > 0.0001 ? (overlap * 0.06) / flatDistance : 0;
          if (!lower.asleep) {
            lower.p.x -= push.x * k * (dy >= 0 ? 1 : -1);
            lower.p.z -= push.z * k * (dy >= 0 ? 1 : -1);
          }
          if (!upper.asleep) {
            upper.p.x += push.x * k * (dy >= 0 ? 1 : -1);
            upper.p.z += push.z * k * (dy >= 0 ? 1 : -1);
            upper.v.x *= 0.9;
            upper.v.z *= 0.9;
            n.copy(UP).applyQuaternion(upper.q);
            axis.crossVectors(n, UP).multiplyScalar(n.y >= 0 ? 1 : -1);
            upper.w.multiplyScalar(0.9).addScaledVector(axis, 30 * h);
          }
        }
      }
    }

    for (const c of coins) {
      if (!c.live || c.asleep) continue;
      const moving = c.v.lengthSq() + c.w.lengthSq() * 0.02;
      c.rest = moving < 0.12 ? c.rest + h : 0;
      if (c.rest > 0.5) {
        c.asleep = true;
        c.v.set(0, 0, 0);
        c.w.set(0, 0, 0);
        this.events.settle?.(c);
      }
    }
  }
}
