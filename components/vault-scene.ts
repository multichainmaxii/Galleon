import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

/**
 * The hero scene: the inside of a vault. Columns of stacked Galleons rise out
 * of the dark on either side, and a lantern, carried by the pointer, picks
 * them out coin by coin. Every surface is drawn to a canvas as a height field
 * and turned into relief, so there are no image or model assets.
 */

const BACKGROUND = 0x070504;
const SIZE = 1024;
const TAU = Math.PI * 2;
const FONT = '"Pirata One", Georgia, serif';

type Ctx = CanvasRenderingContext2D;

function arcText(ctx: Ctx, text: string, radius: number, centre: number, size: number, weight: number, tracking: number, upright: boolean) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width + tracking);
  const span = widths.reduce((a, b) => a + b, 0) / radius;
  // Along the top, letters run clockwise; along the bottom they run the other
  // way so that both read left to right with their feet toward the rim.
  const dir = upright ? -1 : 1;
  let angle = centre - (dir * span) / 2;
  chars.forEach((char, i) => {
    const step = widths[i] / radius;
    const mid = angle + (dir * step) / 2;
    ctx.save();
    ctx.translate(SIZE / 2 + Math.cos(mid) * radius, SIZE / 2 + Math.sin(mid) * radius);
    ctx.rotate(mid + (upright ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(char, 0, 0);
    ctx.restore();
    angle += dir * step;
  });
}

function blank(): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  return { canvas, ctx };
}

/** Rim, beading and inner rule shared by both faces. Height runs black (low) to white (high). */
function strikeBlank(ctx: Ctx) {
  const c = SIZE / 2;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, SIZE, SIZE);
  // The field, very slightly dished toward the centre.
  const field = ctx.createRadialGradient(c, c, 0, c, c, c);
  field.addColorStop(0, "#3a3a3a");
  field.addColorStop(0.85, "#303030");
  field.addColorStop(1, "#2c2c2c");
  ctx.fillStyle = field;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, TAU);
  ctx.fill();
  // Raised rim with a rounded shoulder.
  const rim = ctx.createRadialGradient(c, c, c * 0.9, c, c, c);
  rim.addColorStop(0, "rgba(255,255,255,0)");
  rim.addColorStop(0.25, "#d8d8d8");
  rim.addColorStop(0.7, "#ffffff");
  rim.addColorStop(1, "#bdbdbd");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, TAU);
  ctx.arc(c, c, c * 0.9, 0, TAU, true);
  ctx.fill();
  // Beading.
  const beads = 88;
  for (let i = 0; i < beads; i++) {
    const a = (i / beads) * TAU;
    const x = c + Math.cos(a) * c * 0.865;
    const y = c + Math.sin(a) * c * 0.865;
    // Each bead is a small dome: highest at its centre, falling away to the field.
    const dome = ctx.createRadialGradient(x, y, 0, x, y, 9);
    dome.addColorStop(0, "#ffffff");
    dome.addColorStop(0.55, "#c4c4c4");
    dome.addColorStop(1, "rgba(48,48,48,0)");
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, TAU);
    ctx.fill();
  }
  // Inner rule.
  ctx.strokeStyle = "#b8b8b8";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.585, 0, TAU);
  ctx.stroke();
}

function obverse(): HTMLCanvasElement {
  const { canvas, ctx } = blank();
  const c = SIZE / 2;
  strikeBlank(ctx);
  ctx.fillStyle = "#f4f4f4";
  arcText(ctx, "The Goblin Bank of Solana", c * 0.715, -Math.PI / 2, 84, 400, 7, false);
  arcText(ctx, "MMXXVI", c * 0.715, Math.PI / 2, 70, 400, 14, true);
  for (const a of [Math.PI / 2 - 0.62, Math.PI / 2 + 0.62]) {
    ctx.save();
    ctx.translate(c + Math.cos(a) * c * 0.715, c + Math.sin(a) * c * 0.715);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-9, -9, 18, 18);
    ctx.restore();
  }
  // The mark: a G, twice barred like any respectable currency.
  ctx.font = `400 470px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("G", c - 6, c + 142);
  ctx.fillRect(c + 6, c + 2, 168, 20);
  ctx.fillRect(c + 6, c + 44, 168, 20);
  return canvas;
}

function reverse(): HTMLCanvasElement {
  const { canvas, ctx } = blank();
  const c = SIZE / 2;
  strikeBlank(ctx);
  ctx.fillStyle = "#f4f4f4";
  arcText(ctx, "One Galleon", c * 0.715, -Math.PI / 2, 92, 400, 12, false);
  arcText(ctx, "XVII Sickles · CDXCIII Knuts", c * 0.715, Math.PI / 2, 62, 400, 5, true);
  // A sunburst behind the numeral.
  const rays = 32;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * TAU;
    const long = i % 2 === 0;
    ctx.fillStyle = long ? "#cfcfcf" : "#9c9c9c";
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a - 0.05) * c * 0.2, c + Math.sin(a - 0.05) * c * 0.2);
    ctx.lineTo(c + Math.cos(a) * c * (long ? 0.55 : 0.44), c + Math.sin(a) * c * (long ? 0.55 : 0.44));
    ctx.lineTo(c + Math.cos(a + 0.05) * c * 0.2, c + Math.sin(a + 0.05) * c * 0.2);
    ctx.fill();
  }
  ctx.fillStyle = "#3a3a3a";
  ctx.beginPath();
  ctx.arc(c, c, c * 0.27, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#e0e0e0";
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.font = `400 280px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("I", c, c + 80);
  return canvas;
}

/** Soften a height field so that edges become slopes rather than cliffs. */
function soften(source: HTMLCanvasElement, radius: number): ImageData {
  const { canvas, ctx } = blank();
  if ("filter" in ctx) {
    ctx.filter = `blur(${radius}px)`;
    ctx.drawImage(source, 0, 0);
    ctx.filter = "none";
  } else {
    (ctx as Ctx).drawImage(source, 0, 0);
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/** Height field to tangent-space normal map, plus a roughness map (polished relief, satin field). */
function relief(source: HTMLCanvasElement, strength: number) {
  const height = soften(source, 2.2);
  const { data, width, height: h } = height;
  const normal = new Uint8ClampedArray(data.length);
  const rough = new Uint8ClampedArray(data.length);
  const at = (x: number, y: number) => data[(Math.min(h - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4] / 255;
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const grain = 0.035;
      const nx = -dx + noise() * grain;
      const ny = dy + noise() * grain;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const i = (y * width + x) * 4;
      normal[i] = (nx * inv * 0.5 + 0.5) * 255;
      normal[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
      normal[i + 2] = (inv * 0.5 + 0.5) * 255;
      normal[i + 3] = 255;
      const raised = at(x, y);
      const r = (0.44 - raised * 0.3 + noise() * 0.03) * 255;
      rough[i] = rough[i + 1] = rough[i + 2] = r;
      rough[i + 3] = 255;
    }
  }
  const texture = (pixels: Uint8ClampedArray) => {
    const { canvas, ctx } = blank();
    ctx.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, width, h), 0, 0);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { normalMap: texture(normal), roughnessMap: texture(rough) };
}

/** The milled edge of a single coin. */
function reedingNormal(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 4;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(64, 4);
  for (let x = 0; x < 64; x++) {
    const slope = Math.cos((x / 64) * TAU) * 0.9;
    const inv = 1 / Math.hypot(slope, 1);
    for (let y = 0; y < 4; y++) {
      const i = (y * 64 + x) * 4;
      image.data[i] = (-slope * inv * 0.5 + 0.5) * 255;
      image.data[i + 1] = 128;
      image.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(90, 1);
  return t;
}

/** The side of a column of coins: rounded rims with a dark seam between each, and milling across them. */
function stackNormal(coins: number): THREE.Texture {
  const width = 32;
  const height = 256;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const v = ((y / height) * coins) % 1; // position within one coin, 0 to 1
    // A rim that bulges in the middle and dives into the seam at either end.
    const lean = Math.pow(Math.abs(v * 2 - 1), 5) * Math.sign(v * 2 - 1) * 3.2;
    for (let x = 0; x < width; x++) {
      const mill = Math.cos((x / width) * TAU * 2) * 0.55;
      const inv = 1 / Math.hypot(mill, lean, 1);
      const i = (y * width + x) * 4;
      image.data[i] = (-mill * inv * 0.5 + 0.5) * 255;
      image.data[i + 1] = (lean * inv * 0.5 + 0.5) * 255;
      image.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(22, 1);
  t.anisotropy = 4;
  return t;
}

/**
 * What the gold reflects: a dark stone chamber with a few torch-coloured
 * patches, so each coin shows a hot glint against deep shadow.
 */
function chamber(): THREE.Scene {
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(30, 32, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.02, 0.012, 0.006), side: THREE.BackSide }),
    ),
  );
  const panel = (width: number, height: number, colour: number, power: number, at: [number, number, number]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }),
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel(8, 5, 0xffb25a, 5, [-3, 7, 12]); // the lantern, held high in front
  panel(3, 9, 0xffa64d, 3, [13, 3, 4]); // a torch on the right wall
  panel(3, 9, 0xffa64d, 2.4, [-13, 3, 2]); // and one on the left
  panel(10, 4, 0xffc070, 1.6, [0, 12, -4]); // glow off the ceiling
  panel(8, 6, 0xffd9a0, 0.7, [4, 2, -14]); // a little light back off the far wall
  return room;
}

/** Map a struck face squarely onto each cap, so lettering reads true from either side. */
function squareFaces(geometry: THREE.BufferGeometry) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const nz = normal.getZ(i);
    if (Math.abs(nz) < 0.9) continue;
    const side = nz > 0 ? 1 : -1;
    uv.setXY(i, 0.5 + side * position.getX(i) * 0.5, 0.5 + position.getY(i) * 0.5);
  }
  uv.needsUpdate = true;
}

function glowTexture(inner: string, outer: string): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export async function createVaultScene(mount: HTMLElement, onReady: () => void): Promise<() => void> {
  // The faces are lettered in the display face, so it must be in before striking.
  try {
    await document.fonts.load(`400 64px ${FONT}`);
  } catch {
    /* fall through with whatever serif is to hand */
  }

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({ antialias: !small, powerPreference: "high-performance" });
  renderer.setClearColor(BACKGROUND, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(BACKGROUND, 0.058);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(chamber(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.42;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 70);

  let seed = 20261;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (a: number, b: number) => a + (b - a) * rand();
  const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  // ── Coin and column ──
  const RADIUS = 0.2;
  const THICK = 0.034;
  const PER = 6; // coins in one section of a column
  const SECTION = THICK * PER;
  const gold = new THREE.Color().setRGB(1.0, 0.76, 0.3);
  const face = relief(obverse(), 5.5);
  const faceMaterial = new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 1, ...face });
  const sideMaterial = new THREE.MeshStandardMaterial({
    color: gold,
    metalness: 1,
    roughness: 0.32,
    normalMap: stackNormal(PER),
    normalScale: new THREE.Vector2(1.1, 1.6),
  });
  const edgeMaterial = new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 0.3, normalMap: reedingNormal(), normalScale: new THREE.Vector2(1.2, 1.2) });

  // ── The hoard: columns in a rough grid, low down the middle aisle and climbing to either wall ──
  const transforms: THREE.Matrix4[] = [];
  const tints: THREE.Color[] = [];
  const tops: THREE.Vector3[] = [];
  const dummy = new THREE.Object3D();
  const STEP = 0.47;
  for (let z = 5.5; z > -17; z -= STEP) {
    for (let x = -10; x <= 10; x += STEP) {
      const px = x + between(-0.07, 0.07);
      const pz = z + between(-0.07, 0.07);
      const aisle = Math.abs(px) - (0.9 + Math.sin(pz * 0.45) * 0.35);
      if (aisle < 0 && rand() > 0.12) continue; // the aisle is mostly bare flagstone
      if (rand() < 0.1) continue;
      const wall = smooth(0, 5.5, aisle);
      const back = smooth(-3, -15, pz);
      const swell = 0.75 + 0.25 * Math.sin(px * 1.3 + pz * 0.7) * Math.cos(pz * 0.9 - px * 0.4);
      const tall = (0.16 + wall * 2.9 + back * 1.5) * swell * between(0.55, 1.2);
      const sections = Math.max(1, Math.round(tall / SECTION));
      const tint = new THREE.Color().setRGB(between(0.82, 1.08), between(0.8, 1), between(0.7, 1));
      let ox = 0;
      let oz = 0;
      const sunk = rand() * SECTION * 0.8; // so the columns do not all end on the same coin
      for (let k = 0; k < sections; k++) {
        ox += between(-0.012, 0.012);
        oz += between(-0.012, 0.012);
        dummy.position.set(px + ox, (k + 0.5) * SECTION - sunk, pz + oz);
        dummy.rotation.set(between(-0.012, 0.012), rand() * TAU, between(-0.012, 0.012));
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        transforms.push(dummy.matrix.clone());
        tints.push(tint);
      }
      tops.push(new THREE.Vector3(px + ox, sections * SECTION - sunk, pz + oz));
    }
  }
  const column = new THREE.CylinderGeometry(RADIUS, RADIUS, SECTION, small ? 12 : 18, 1);
  const hoard = new THREE.InstancedMesh(column, [sideMaterial, faceMaterial, faceMaterial], transforms.length);
  transforms.forEach((m, i) => {
    hoard.setMatrixAt(i, m);
    hoard.setColorAt(i, tints[i]);
  });
  hoard.frustumCulled = false;
  scene.add(hoard);

  // ── Loose coins: spilled across the aisle, and one or two askew on top of each column ──
  const coin = new THREE.CylinderGeometry(RADIUS, RADIUS, THICK, small ? 16 : 28, 1);
  const spilled = small ? 260 : 520;
  const capped = tops.filter(() => rand() < 0.6);
  const loose = new THREE.InstancedMesh(coin, [edgeMaterial, faceMaterial, faceMaterial], spilled + capped.length);
  let n = 0;
  for (let i = 0; i < spilled; i++) {
    const z = between(-12, 5.5);
    const x = between(-1, 1) * (1.5 + rand() * 1.2) + Math.sin(z * 0.45) * 0.2;
    const leaning = rand() < 0.16;
    dummy.position.set(x, leaning ? RADIUS * between(0.5, 0.95) : THICK * between(0.5, 3.5), z);
    dummy.rotation.set(leaning ? between(0.9, 1.45) : between(-0.22, 0.22), rand() * TAU, leaning ? 0 : between(-0.22, 0.22));
    dummy.updateMatrix();
    loose.setMatrixAt(n, dummy.matrix);
    loose.setColorAt(n++, new THREE.Color().setRGB(between(0.85, 1.08), between(0.82, 1), between(0.72, 1)));
  }
  for (const top of capped) {
    dummy.position.set(top.x + between(-0.05, 0.05), top.y + THICK * 0.6, top.z + between(-0.05, 0.05));
    dummy.rotation.set(between(-0.16, 0.16), rand() * TAU, between(-0.16, 0.16));
    dummy.updateMatrix();
    loose.setMatrixAt(n, dummy.matrix);
    loose.setColorAt(n++, new THREE.Color().setRGB(between(0.9, 1.08), between(0.85, 1), between(0.75, 1)));
  }
  loose.frustumCulled = false;
  scene.add(loose);

  // ── Flagstones ──
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshStandardMaterial({ color: 0x0d0906, metalness: 0, roughness: 1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -10;
  scene.add(floor);

  // ── Dust in the lantern light ──
  const DUST = small ? 160 : 380;
  const dustPositions = new Float32Array(DUST * 3);
  const dustSpeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPositions[i * 3] = between(-9, 9);
    dustPositions[i * 3 + 1] = between(0, 7);
    dustPositions[i * 3 + 2] = between(-10, 6);
    dustSpeed[i] = between(0.04, 0.16);
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      map: glowTexture("rgba(255,226,160,1)", "rgba(255,170,70,.5)"),
      color: 0xffc070,
      size: 0.06,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(dust);

  // ── Light: a lantern in the hand, and torches burning low on either wall ──
  const lantern = new THREE.PointLight(0xffc27a, 0, 18, 1.7);
  scene.add(lantern);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture("rgba(255,214,150,.95)", "rgba(255,140,50,.22)"),
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  glow.scale.setScalar(1.15);
  scene.add(glow);
  const torches = [
    [-6.5, 4.6, -5.5],
    [6.5, 4.6, -7.5],
    [0, 5, -15],
  ].map(([x, y, z]) => {
    const torch = new THREE.PointLight(0xffa040, 12, 22, 1.6);
    torch.position.set(x, y, z);
    scene.add(torch);
    return torch;
  });

  // ── Post ──
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.6, 0.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const resize = () => {
    const width = mount.clientWidth || 1;
    const height = mount.clientHeight || 1;
    const ratio = Math.min(window.devicePixelRatio || 1, width < 720 ? 1.5 : 1.75);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.fov = camera.aspect > 1 ? 40 : 58; // open the lens on a tall screen so both walls stay in frame
    camera.updateProjectionMatrix();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(mount);

  // ── Motion ──
  const pointer = new THREE.Vector2(0.32, 0.1);
  const eased = pointer.clone();
  let held = false; // whether a pointer has taken the lantern yet
  const onPointer = (event: PointerEvent) => {
    held = true;
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  let visible = true;
  const watcher = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0 });
  watcher.observe(mount);

  const clock = new THREE.Clock();
  const aim = new THREE.Vector3();
  let frame = 0;
  let announced = false;
  const draw = () => {
    const t = clock.getElapsedTime();
    const intro = still ? 1 : 1 - Math.pow(1 - Math.min(1, t / 3), 3);
    const scroll = Math.min(1.2, window.scrollY / Math.max(1, mount.clientHeight));
    if (!held && !still) pointer.set(Math.sin(t * 0.22) * 0.55, 0.1 + Math.sin(t * 0.31) * 0.12);
    eased.lerp(pointer, 0.05);

    // Walk in from the door, and sink toward the floor as the page scrolls on.
    camera.position.set(eased.x * 0.45, 1.9 - scroll * 0.6 + eased.y * 0.12, 9.6 - intro * 1.4 - scroll * 1.5);
    aim.set(eased.x * 0.9, 4.1 - scroll * 1.6, -6);
    camera.lookAt(aim);

    const flicker = still ? 1 : 0.9 + 0.06 * Math.sin(t * 11.3) + 0.04 * Math.sin(t * 23.7 + 1.3);
    lantern.position.set(eased.x * 5.2, 2.6 + eased.y * 1.6, 2.6 - Math.abs(eased.x) * 0.8);
    lantern.intensity = 24 * intro * flicker;
    glow.position.copy(lantern.position);
    glow.material.opacity = 0.4 * intro * flicker;
    torches.forEach((torch, i) => (torch.intensity = (i === 2 ? 16 : 11) * (still ? 1 : 0.85 + 0.15 * Math.sin(t * (7 + i * 2.3) + i))));

    if (!still) {
      for (let i = 0; i < DUST; i++) {
        let y = dustPositions[i * 3 + 1] + dustSpeed[i] * 0.01;
        if (y > 7) y = 0;
        dustPositions[i * 3 + 1] = y;
        dustPositions[i * 3] += Math.sin(t * 0.5 + i) * 0.0009;
      }
      dustGeometry.attributes.position.needsUpdate = true;
    }

    composer.render();
    if (!announced) {
      announced = true;
      onReady();
    }
  };
  const loop = () => {
    frame = requestAnimationFrame(loop);
    if (visible && !document.hidden) draw();
  };
  if (still) {
    draw();
    window.addEventListener("resize", draw);
  } else {
    loop();
  }

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("resize", draw);
    observer.disconnect();
    watcher.disconnect();
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      for (const material of materials) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
        material.dispose();
      }
    });
    environment.dispose();
    pmrem.dispose();
    composer.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
