/** Shared building blocks for every scene: the palette, materials, light rig, textures and small helpers. */
import * as THREE from "three";
import type { Tier } from "./engine";

export const C = {
  ink: "#2a1245",
  sky: "#3b1a8a",
  violet: "#6d3be0",
  lilac: "#b79cff",
  mint: "#7af0b0",
  emerald: "#18c46e",
  forest: "#0b8a4c",
  gold: "#ffc93c",
  amber: "#f59e0b",
  cream: "#fff3d6",
  pink: "#ff6fb5",
  red: "#ff5a4f",
  blue: "#58b8ff",
};

export const rand = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Frame-rate independent easing toward a target. */
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const smooth = (k: number) => k * k * (3 - 2 * k);
export const outBack = (k: number, s = 1.9) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
export const outElastic = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : Math.pow(2, -9 * k) * Math.sin(((k * 10 - 0.75) * Math.PI * 2) / 3) + 1);

/** A value on a spring: set `to`, call `step`, read `at`. Overshoots, which is the point. */
export class Spring {
  at: number;
  to: number;
  speed = 0;
  constructor(
    value = 0,
    public stiff = 170,
    public soft = 13,
  ) {
    this.at = this.to = value;
  }
  step(dt: number) {
    if (dt <= 0) {
      this.at = this.to;
      this.speed = 0;
      return this.at;
    }
    this.speed += ((this.to - this.at) * this.stiff - this.speed * this.soft) * dt;
    this.at += this.speed * dt;
    return this.at;
  }
  kick(amount: number) {
    this.speed += amount;
  }
}

export function canvasTexture(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void, colour = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A painted studio for reflections: a lilac ceiling, a warm floor and a few softboxes for the gold to catch. */
export function makeEnv(renderer: THREE.WebGLRenderer) {
  const sky = canvasTexture(512, 256, (g) => {
    const fill = g.createLinearGradient(0, 0, 0, 256);
    fill.addColorStop(0, "#d9c8ff");
    fill.addColorStop(0.45, "#fff0d2");
    fill.addColorStop(0.55, "#ffd9a0");
    fill.addColorStop(1, "#4a2c96");
    g.fillStyle = fill;
    g.fillRect(0, 0, 512, 256);
    const box = (x: number, y: number, r: number, colour: string) => {
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, colour);
      glow.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = glow;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    box(110, 60, 80, "rgba(255,255,255,1)");
    box(380, 50, 60, "rgba(255,250,235,1)");
    box(260, 96, 44, "rgba(255,236,190,.9)");
    box(470, 120, 50, "rgba(150,255,200,.55)");
    box(30, 150, 60, "rgba(190,150,255,.6)");
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(sky).texture;
  pmrem.dispose();
  sky.dispose();
  return env;
}

type ClayOptions = { rough?: number; metal?: number; rim?: number; rimColour?: string; emissive?: string; glow?: number; flat?: boolean; opacity?: number; side?: THREE.Side };

/** The house look: soft, slightly glossy "vinyl toy" surfaces with a light rim so shapes read against any backdrop. */
export function clay(colour: string | number, o: ClayOptions = {}) {
  const material = new THREE.MeshStandardMaterial({
    color: colour,
    roughness: o.rough ?? 0.55,
    metalness: o.metal ?? 0,
    envMapIntensity: 0.42,
    flatShading: o.flat ?? false,
    side: o.side ?? THREE.FrontSide,
  });
  if (o.emissive) {
    material.emissive.set(o.emissive);
    material.emissiveIntensity = o.glow ?? 1;
  }
  if (o.opacity !== undefined) {
    material.transparent = true;
    material.opacity = o.opacity;
  }
  const rim = { value: new THREE.Color(o.rimColour ?? "#ffffff") };
  const strength = { value: o.rim ?? 0.28 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = rim;
    shader.uniforms.uRimStrength = strength;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRim;\nuniform float uRimStrength;")
      .replace(
        "#include <opaque_fragment>",
        "float rimLight = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.4);\noutgoingLight += uRim * rimLight * uRimStrength;\n#include <opaque_fragment>",
      );
  };
  material.customProgramCacheKey = () => "clay";
  return material;
}

export function metal(colour: string, rough = 0.28) {
  return new THREE.MeshStandardMaterial({ color: colour, metalness: 1, roughness: rough, envMapIntensity: 1.25 });
}

export const METALS = { gold: "#ffc531", silver: "#e3e8f4", bronze: "#d9824a" } as const;
export type Metal = keyof typeof METALS;

/** Clear glass that costs one ordinary draw: mostly reflection, a little tint. */
export function glass(tint = "#ffffff", opacity = 0.26) {
  return new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.05, metalness: 0, transparent: true, opacity, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false });
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  return m;
}

/** Shorthand for a positioned, scaled, rotated mesh added to a parent. */
export function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], at: [number, number, number] = [0, 0, 0], size: [number, number, number] | number = 1, turn: [number, number, number] = [0, 0, 0]) {
  const m = mesh(geometry, material);
  m.position.set(...at);
  if (typeof size === "number") m.scale.setScalar(size);
  else m.scale.set(...size);
  m.rotation.set(...turn);
  parent.add(m);
  return m;
}

export function group(parent: THREE.Object3D, at: [number, number, number] = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...at);
  parent.add(g);
  return g;
}

const cache = new Map<string, THREE.BufferGeometry>();
function shared(key: string, make: () => THREE.BufferGeometry) {
  let found = cache.get(key);
  if (!found) cache.set(key, (found = make()));
  return found;
}
export const ball = (detail = 24) => shared(`ball${detail}`, () => new THREE.SphereGeometry(1, detail, Math.round(detail * 0.7)));
export const dome = () => shared("dome", () => new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2));
export const cone = (detail = 20) => shared(`cone${detail}`, () => new THREE.ConeGeometry(1, 1, detail));
export const tube = (detail = 20) => shared(`tube${detail}`, () => new THREE.CylinderGeometry(1, 1, 1, detail));
export const pill = () => shared("pill", () => new THREE.CapsuleGeometry(1, 1, 6, 14));
export const ring = (thick = 0.18) => shared(`ring${thick}`, () => new THREE.TorusGeometry(1, thick, 10, 28));
export const disc = () => shared("disc", () => new THREE.CircleGeometry(1, 32));

/** A turned shape from a profile of [radius, height] pairs. */
export function lathe(profile: [number, number][], detail = 28) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    detail,
  );
}

/** A soft dark pool under something, for depth where real shadows are off or too faint. */
let shadowTexture: THREE.Texture | undefined;
export function blob(parent: THREE.Object3D, radius: number, at: [number, number, number] = [0, 0.012, 0], strength = 0.42) {
  shadowTexture ??= canvasTexture(64, 64, (g) => {
    const fade = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    fade.addColorStop(0, "rgba(30,10,60,1)");
    fade.addColorStop(1, "rgba(30,10,60,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  });
  const m = new THREE.Mesh(disc(), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: strength, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(...at);
  m.scale.setScalar(radius);
  m.renderOrder = 1;
  parent.add(m);
  return m;
}

/** A glowing dot that always faces the camera: candle flames, magic, moonlight. */
let glowTexture: THREE.Texture | undefined;
export function glow(parent: THREE.Object3D, colour: string, size: number, at: [number, number, number] = [0, 0, 0], opacity = 1) {
  glowTexture ??= canvasTexture(64, 64, (g) => {
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "rgba(255,255,255,1)");
    fade.addColorStop(0.25, "rgba(255,255,255,.55)");
    fade.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  sprite.position.set(...at);
  sprite.scale.setScalar(size);
  parent.add(sprite);
  return sprite;
}

/** The standard three-point rig: a warm key that casts the shadows, a cool fill from the sky and a violet kicker from behind. */
export function lights(scene: THREE.Scene, tier: Tier, env: THREE.Texture, reach = 9, from: [number, number, number] = [-4, 8, 6]) {
  scene.environment = env;
  scene.add(new THREE.HemisphereLight("#d9ccff", "#6a3f8a", 0.5));
  const key = new THREE.DirectionalLight("#fff0cf", 3.1);
  key.position.set(...from);
  if (tier !== "low") {
    key.castShadow = true;
    const size = tier === "high" ? 2048 : 1024;
    key.shadow.mapSize.set(size, size);
    const cam = key.shadow.camera;
    cam.left = cam.bottom = -reach;
    cam.right = cam.top = reach;
    cam.near = 0.5;
    cam.far = 40;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 5;
  }
  scene.add(key);
  const kicker = new THREE.DirectionalLight("#9b7bff", 1.3);
  kicker.position.set(5, 4, -6);
  scene.add(kicker);
  return key;
}

/** A see-through floor that only shows the shadows falling on it, so the page's own colours show beneath. */
export function shadowFloor(scene: THREE.Scene, size = 40, opacity = 0.3) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity, color: "#1c0845" }));
  floor.renderOrder = 1;
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  return floor;
}

/** A cartoon eye: white, iris, pupil, a glint, and a lid that blinks. `look` turns the gaze. */
export function eye(parent: THREE.Object3D, radius: number, at: [number, number, number], iris: string, skin: THREE.Material) {
  const root = group(parent, at);
  part(root, ball(20), clay("#ffffff", { rough: 0.22, rim: 0.1 }), [0, 0, 0], radius);
  const gaze = group(root);
  part(gaze, ball(16), clay(iris, { rough: 0.3 }), [0, 0, radius * 0.72], [radius * 0.56, radius * 0.56, radius * 0.34]);
  part(gaze, ball(12), clay("#160a26", { rough: 0.2 }), [0, 0, radius * 0.9], [radius * 0.32, radius * 0.32, radius * 0.2]);
  part(gaze, ball(8), new THREE.MeshBasicMaterial({ color: "#ffffff" }), [radius * 0.2, radius * 0.24, radius * 1.02], radius * 0.13);
  const lid = part(root, dome(), skin, [0, 0, 0], radius * 1.09);
  lid.rotation.x = -1.2;
  lid.userData.live = true;
  return {
    root,
    look(x: number, y: number) {
      gaze.rotation.set(-y * 0.5, x * 0.6, 0);
    },
    /** 0 is wide open, 1 is shut. */
    shut(amount: number) {
      lid.rotation.x = lerp(-1.2, 0.5, amount);
    },
  };
}

/** A blink timer shared by every character. Returns 0 to 1, where 1 is shut. */
export function blinker() {
  let next = rand(1, 4);
  let phase = -1;
  return (dt: number) => {
    if (phase < 0) {
      next -= dt;
      if (next <= 0) phase = 0;
      return 0;
    }
    phase += dt * 9;
    if (phase >= 2) {
      phase = -1;
      next = rand(1.6, 5);
      return 0;
    }
    return phase < 1 ? phase : 2 - phase;
  };
}

/** Words on a floating card, for stamps, signs and the dragon's snores. */
export function label(text: string, colour: string, size = 96, font = "Spicy Rice", stroke = "#2a1245") {
  const texture = canvasTexture(512, 256, (g) => {
    g.font = `${size}px "${font}", system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = size * 0.16;
    g.strokeStyle = stroke;
    g.strokeText(text, 256, 132);
    g.fillStyle = colour;
    g.fillText(text, 256, 132);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(2, 1, 1);
  return sprite;
}

/** Frees everything under a root. Shared geometry in the cache is left alone. */
export function scrap(root: THREE.Object3D) {
  const keep = new Set(cache.values());
  root.traverse((node) => {
    const m = node as THREE.Mesh;
    if (m.geometry && !keep.has(m.geometry)) m.geometry.dispose();
    const materials = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const material of materials) {
      const map = (material as THREE.MeshStandardMaterial).map;
      if (map && map !== shadowTexture && map !== glowTexture) map.dispose();
      material.dispose();
    }
  });
}

/** Fits a camera so a box of the given width and height is in view at any stage shape, tall or wide. */
export function frame(camera: THREE.PerspectiveCamera, width: number, height: number, aspect: number) {
  const half = THREE.MathUtils.degToRad(camera.fov / 2);
  const forHeight = height / 2 / Math.tan(half);
  const forWidth = width / 2 / (Math.tan(half) * aspect);
  return Math.max(forHeight, forWidth);
}

/** A rounded limb between two points. */
export function rod(parent: THREE.Object3D, material: THREE.Material, from: [number, number, number], to: [number, number, number], radius: number) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const length = a.distanceTo(b);
  const m = mesh(new THREE.CapsuleGeometry(radius, length, 5, 12), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  parent.add(m);
  return m;
}

/** A jump with squash and stretch: call `hop`, then `step` every frame and apply `y` and `squash`. */
export class Hopper {
  y = 0;
  private vy = 0;
  private air = false;
  readonly squash = new Spring(0, 260, 12);
  hop(power = 4.2) {
    if (this.air) return;
    this.air = true;
    this.vy = power;
    this.squash.kick(4);
  }
  step(dt: number) {
    if (this.air) {
      this.vy -= 16 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.air = false;
        this.squash.kick(-7);
      }
    }
    this.squash.step(dt);
  }
  /** Scales a root: taller and thinner on the way up, short and wide on landing. */
  apply(root: THREE.Object3D, base = 1) {
    const s = clamp(this.squash.at, -0.35, 0.35);
    root.scale.set(base * (1 - s * 0.5), base * (1 + s), base * (1 - s * 0.5));
  }
}

/**
 * Cuts draw calls: inside every group, still meshes that share a material become one mesh.
 * Joints are groups, so rigs keep working. Give a mesh `userData.live = true` if code moves it later.
 */
export function fuse(root: THREE.Object3D) {
  const groups: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh && !(node as THREE.Sprite).isSprite && !(node as THREE.Points).isPoints) groups.push(node);
  });
  for (const parent of groups) {
    const sets = new Map<string, THREE.Mesh[]>();
    for (const child of parent.children) {
      const m = child as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || m.userData.live || Array.isArray(m.material) || m.children.length || !m.visible) continue;
      const id = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}|${m.renderOrder}`;
      if (!sets.has(id)) sets.set(id, []);
      sets.get(id)!.push(m);
    }
    for (const meshes of sets.values()) {
      if (meshes.length < 2) continue;
      let total = 0;
      const pieces = meshes.map((m) => {
        m.updateMatrix();
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(m.matrix);
        if (m.matrix.determinant() < 0) {
          for (const name of ["position", "normal", "uv"]) {
            const a = g.attributes[name];
            if (!a) continue;
            for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
              const at = (i + 1) * a.itemSize + k;
              const swap = a.array[at];
              a.array[at] = a.array[at + a.itemSize];
              a.array[at + a.itemSize] = swap;
            }
          }
        }
        total += g.attributes.position.count;
        return g;
      });
      const position = new Float32Array(total * 3);
      const normal = new Float32Array(total * 3);
      const uv = new Float32Array(total * 2);
      let at = 0;
      for (const g of pieces) {
        position.set(g.attributes.position.array, at * 3);
        if (g.attributes.normal) normal.set(g.attributes.normal.array, at * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
        at += g.attributes.position.count;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute("position", new THREE.BufferAttribute(position, 3));
      merged.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
      merged.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      const first = meshes[0];
      const one = new THREE.Mesh(merged, first.material);
      one.castShadow = first.castShadow;
      one.receiveShadow = first.receiveShadow;
      one.renderOrder = first.renderOrder;
      for (const m of meshes) parent.remove(m);
      parent.add(one);
    }
  }
  return root;
}

/** Marks meshes that code animates directly, so `fuse` leaves them alone. */
export function live<T extends THREE.Object3D>(...objects: T[]) {
  for (const o of objects) o.userData.live = true;
  return objects[0];
}
