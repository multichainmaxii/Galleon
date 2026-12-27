import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

/**
 * The hero scene: one struck-gold Galleon, lit like a film prop, with lesser
 * coins and gold dust adrift behind it. Everything on the coin's faces is drawn
 * to a canvas as a height field and turned into relief, so there are no assets.
 */

const BACKGROUND = 0x05060a;
const SIZE = 1024;
const TAU = Math.PI * 2;
const FONT = '"Cinzel Variable", Cinzel, Georgia, serif';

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
  arcText(ctx, "THE GOBLIN BANK OF SOLANA", c * 0.715, -Math.PI / 2, 62, 700, 9, false);
  arcText(ctx, "MMXXVI", c * 0.715, Math.PI / 2, 54, 700, 16, true);
  for (const a of [Math.PI / 2 - 0.62, Math.PI / 2 + 0.62]) {
    ctx.save();
    ctx.translate(c + Math.cos(a) * c * 0.715, c + Math.sin(a) * c * 0.715);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-9, -9, 18, 18);
    ctx.restore();
  }
  // The mark: a G, twice barred like any respectable currency.
  ctx.font = `800 400px ${FONT}`;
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
  arcText(ctx, "ONE GALLEON", c * 0.715, -Math.PI / 2, 70, 700, 18, false);
  arcText(ctx, "XVII SICKLES · CDXCIII KNUTS", c * 0.715, Math.PI / 2, 46, 700, 7, true);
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
  ctx.font = `800 230px ${FONT}`;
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
  t.repeat.set(150, 1);
  return t;
}

/**
 * A jeweller's studio to reflect in the metal: a dark, warm room with a few
 * soft panels, so the gold reads as gold with deep shadow between highlights.
 */
function studio(): THREE.Scene {
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(30, 32, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.035, 0.024, 0.012), side: THREE.BackSide }),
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
  panel(12, 7, 0xffe0aa, 4.2, [-8, 9, 10]); // warm key, high and left of the camera
  panel(2.5, 16, 0xfff4e0, 3.2, [11, 1, 7]); // tall strip to the right
  panel(10, 3, 0xffa850, 1.6, [1, -10, 7]); // amber bounce from below
  panel(7, 7, 0x5a78ff, 2.4, [-9, -2, -9]); // cool rim from behind
  panel(7, 7, 0xffcf85, 1.4, [9, 6, -9]);
  panel(9, 9, 0xffdca0, 1.2, [0, 12, -2]); // overhead, so tumbling coins catch a flash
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

export async function createCoinScene(mount: HTMLElement, onReady: () => void): Promise<() => void> {
  // The faces are lettered in the display face, so it must be in before striking.
  try {
    await Promise.all([document.fonts.load(`800 64px ${FONT}`), document.fonts.load(`700 64px ${FONT}`)]);
  } catch {
    /* fall through with whatever serif is to hand */
  }

  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor(BACKGROUND, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(BACKGROUND, 0.075);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(studio(), 0.035).texture;
  scene.environment = environment;
  scene.environmentIntensity = 1;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 0, 7);

  // ── The coin ──
  const gold = new THREE.Color().setRGB(1.0, 0.71, 0.26);
  const faceA = relief(obverse(), 5.5);
  const faceB = relief(reverse(), 5.5);
  const normalScale = new THREE.Vector2(1, 1);
  const edge = new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 0.3, normalMap: reedingNormal(), normalScale: new THREE.Vector2(1.4, 1.4) });
  const front = new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 1, ...faceA, normalScale });
  const back = new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 1, ...faceB, normalScale });
  const geometry = new THREE.CylinderGeometry(1, 1, 0.13, 160, 1);
  geometry.rotateX(Math.PI / 2); // faces now look along ±Z
  squareFaces(geometry);
  const coin = new THREE.Mesh(geometry, [edge, front, back]);
  const rig = new THREE.Group();
  rig.add(coin);
  scene.add(rig);

  // ── Lesser coins, adrift in the dark ──
  const drifters: { mesh: THREE.Mesh; spin: THREE.Vector3; base: THREE.Vector3; phase: number }[] = [];
  const places: [number, number, number, number][] = [
    [0.3, 2.4, -4.5, 0.34],
    [5.2, 2.2, -5.5, 0.46],
    [4.9, -1.9, -3.4, 0.32],
    [0.9, -2.6, -6, 0.44],
    [-5.6, 2.6, -10, 0.6],
    [-3.2, -3.2, -9, 0.5],
    [7.5, 0.3, -11, 0.7],
    [2.2, 3.6, -12, 0.65],
  ];
  places.forEach(([x, y, z, s], i) => {
    const mesh = new THREE.Mesh(geometry, [edge, front, back]);
    mesh.scale.setScalar(s);
    mesh.position.set(x, y, z);
    mesh.rotation.set(i * 1.3, i * 0.7, i * 2.1);
    scene.add(mesh);
    drifters.push({ mesh, spin: new THREE.Vector3(0.12 + (i % 3) * 0.05, 0.2 + (i % 4) * 0.04, 0.05), base: mesh.position.clone(), phase: i * 1.7 });
  });

  // ── Gold dust ──
  const DUST = 420;
  const dustPositions = new Float32Array(DUST * 3);
  const dustSpeed = new Float32Array(DUST);
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < DUST; i++) {
    dustPositions[i * 3] = (rand() - 0.5) * 16;
    dustPositions[i * 3 + 1] = (rand() - 0.5) * 9;
    dustPositions[i * 3 + 2] = -rand() * 10 + 3;
    dustSpeed[i] = 0.05 + rand() * 0.14;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      map: glowTexture("rgba(255,236,170,1)", "rgba(255,190,80,.55)"),
      color: 0xffd58a,
      size: 0.07,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(dust);

  // ── Light ──
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture("rgba(255,170,70,.24)", "rgba(170,95,25,.09)"),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  aura.scale.setScalar(5.2);
  aura.position.z = -1.2;
  rig.add(aura);
  const key = new THREE.PointLight(0xffe6bf, 5, 30, 2);
  key.position.set(-2.5, 3, 5);
  scene.add(key);
  const rimLight = new THREE.DirectionalLight(0x6f8cff, 0.9);
  rimLight.position.set(4, -1, -4);
  scene.add(rimLight);
  const warm = new THREE.DirectionalLight(0xff9a3c, 0.5);
  warm.position.set(-5, -3, 2);
  scene.add(warm);

  // ── Post ──
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.55, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── Layout ──
  let home = new THREE.Vector3();
  let baseScale = 1;
  const resize = () => {
    const width = mount.clientWidth || 1;
    const height = mount.clientHeight || 1;
    const ratio = Math.min(window.devicePixelRatio || 1, width < 720 ? 1.5 : 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const viewHeight = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const viewWidth = viewHeight * camera.aspect;
    if (camera.aspect > 1.05) {
      // Wide: the coin holds the right-hand side.
      baseScale = Math.min(1.3, viewWidth * 0.175);
      home = new THREE.Vector3(viewWidth * 0.225, 0.02, 0);
    } else {
      // Tall: the coin rides above the headline.
      baseScale = Math.min(1.05, viewWidth * 0.33);
      home = new THREE.Vector3(0, viewHeight * 0.24, 0);
    }
    // On a narrow screen the lesser coins shrink back so they do not crowd the one that matters.
    drifters.forEach((d, i) => d.mesh.scale.setScalar(places[i][3] * (camera.aspect > 1.05 ? 1 : 0.55)));
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(mount);

  // ── Motion ──
  const pointer = new THREE.Vector2();
  const eased = new THREE.Vector2();
  const onPointer = (event: PointerEvent) => {
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  let visible = true;
  const watcher = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0 });
  watcher.observe(mount);

  const clock = new THREE.Clock();
  let frame = 0;
  let announced = false;
  const draw = () => {
    const t = clock.getElapsedTime();
    const intro = still ? 1 : 1 - Math.pow(1 - Math.min(1, t / 2.2), 4);
    const scroll = Math.min(1.2, window.scrollY / Math.max(1, mount.clientHeight));
    eased.lerp(pointer, 0.06);

    rig.position.set(home.x, home.y + scroll * 1.6 + (still ? 0 : Math.sin(t * 0.8) * 0.06), home.z - scroll * 1.5);
    rig.scale.setScalar(baseScale * (0.72 + 0.28 * intro));
    // A slow sway about the upright, a full turn on entry, and a flip as the page scrolls away.
    rig.rotation.y = (still ? 0.35 : Math.sin(t * 0.45) * 0.42) + (1 - intro) * -TAU * 1.25 + scroll * Math.PI + eased.x * 0.5;
    rig.rotation.x = -0.12 + (still ? 0 : Math.sin(t * 0.6) * 0.05) - eased.y * 0.35;
    rig.rotation.z = -0.08;
    aura.material.opacity = intro;
    key.position.set(-2.5 + eased.x * 5, 3 + eased.y * 3, 5);

    if (!still) {
      for (const d of drifters) {
        d.mesh.rotation.x += d.spin.x * 0.01;
        d.mesh.rotation.y += d.spin.y * 0.01;
        d.mesh.position.y = d.base.y + Math.sin(t * 0.3 + d.phase) * 0.35 + scroll * 0.8;
        d.mesh.position.x = d.base.x + eased.x * -0.25;
      }
      for (let i = 0; i < DUST; i++) {
        let y = dustPositions[i * 3 + 1] + dustSpeed[i] * 0.012;
        if (y > 4.5) y = -4.5;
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
