/**
 * One WebGL renderer for the whole site.
 *
 * Each 3D scene on a page is a "stage": a plain element that asks for the renderer. Only one stage is
 * drawn at a time, the one most in view, and the single canvas is moved into it, so it scrolls with the
 * page like any other element. A stage that loses the renderer keeps a snapshot of its last frame.
 */
import * as THREE from "three";
import { makeEnv } from "./kit";

export type Tier = "low" | "mid" | "high";
export type Emit = (name: string, detail?: unknown) => void;

export type Ctx = {
  renderer: THREE.WebGLRenderer;
  tier: Tier;
  /** The visitor asked for reduced motion: build the finished picture and hold still. */
  reduced: boolean;
  env: THREE.Texture;
  emit: Emit;
  props: Record<string, unknown>;
};

export interface Act {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(dt: number, t: number): void;
  resize?(width: number, height: number): void;
  on?(name: string, detail?: unknown): void;
  /** x and y run from -1 to 1 across the stage, y up. */
  pointer?(kind: "down" | "move" | "up" | "tap", x: number, y: number): void;
  /** How far the stage has been scrolled past, 0 to 1. */
  scroll?(progress: number): void;
  dispose?(): void;
}

export type Maker = (ctx: Ctx) => Act;
type Loader = () => Promise<{ default: Maker }>;

type Host = {
  el: HTMLElement;
  load: Loader;
  props: Record<string, unknown>;
  emit: Emit;
  priority: number;
  seen: number;
  act?: Act;
  loading?: boolean;
  queue: [string, unknown][];
  off: () => void;
};

export type Handle = { send(name: string, detail?: unknown): void; detach(): void };

let renderer: THREE.WebGLRenderer | undefined;
let env: THREE.Texture | undefined;
let dead = false;
let tier: Tier = "mid";
let reduced = false;
let cap = 1.5;
let scale = 1;
const hosts = new Set<Host>();
let active: Host | undefined;
let frame = 0;
let last = 0;
let clock = 0;
let slow = 0;
let stills = 0;
let watcher: IntersectionObserver | undefined;

function pickTier(): Tier {
  const touch = matchMedia("(pointer: coarse)").matches || Math.min(screen.width, screen.height) < 820;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  if (touch) return cores <= 4 || memory <= 3 ? "low" : "mid";
  return cores <= 4 ? "mid" : "high";
}

function boot(): boolean {
  if (renderer) return true;
  if (dead) return false;
  try {
    // Ask the browser first: three.js reports a missing context as console errors.
    const probe = document.createElement("canvas");
    if (!probe.getContext("webgl2")) throw new Error("no WebGL");
    tier = pickTier();
    reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    cap = tier === "high" ? 2 : tier === "mid" ? 1.5 : 1;
    renderer = new THREE.WebGLRenderer({ antialias: tier !== "low", alpha: true, powerPreference: "high-performance" });
  } catch {
    dead = true;
    return false;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = tier !== "low";
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.className = "stage-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
  env = makeEnv(renderer);
  addEventListener("resize", () => fit());
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  return true;
}

function fit() {
  if (!renderer || !active) return;
  const { clientWidth: w, clientHeight: h } = active.el;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap) * scale);
  renderer.setSize(w, h, false);
  if (active.act) {
    active.act.camera.aspect = w / h;
    active.act.resize?.(w, h);
    active.act.camera.updateProjectionMatrix();
  }
  stills = 4;
  start();
}

function draw(host: Host) {
  if (renderer && host.act) renderer.render(host.act.scene, host.act.camera);
}

function tick(now: number) {
  frame = 0;
  const host = active;
  if (!host?.act || !renderer) return;
  const ms = last ? now - last : 16;
  last = now;
  const dt = Math.min(0.05, ms / 1000);
  clock += dt;

  const box = host.el.getBoundingClientRect();
  host.act.scroll?.(Math.min(1, Math.max(0, -box.top / Math.max(1, box.height))));
  host.act.update(reduced ? 0 : dt, clock);
  draw(host);

  // Give up resolution before giving up frame rate.
  if (!reduced && ms < 200) {
    slow = ms > 24 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 50 && scale > 0.55) {
      scale *= 0.82;
      slow = 0;
      fit();
    }
  }

  if (reduced) {
    if (--stills > 0) frame = requestAnimationFrame(tick);
    return;
  }
  frame = requestAnimationFrame(tick);
}

function start() {
  if (frame || document.hidden || !active?.act) return;
  last = 0;
  frame = requestAnimationFrame(tick);
}

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
}

/** Leave a picture of the last frame behind, so a stage that scrolls out of use does not go blank. */
function snapshot(host: Host) {
  if (!renderer || !host.act || !host.el.isConnected) return;
  try {
    draw(host);
    host.el.style.setProperty("--poster", `url(${renderer.domElement.toDataURL("image/webp", 0.86)})`);
    host.el.classList.add("has-poster");
  } catch {
    /* a tainted or lost canvas simply leaves no poster */
  }
}

function choose() {
  let best: Host | undefined;
  for (const host of hosts) {
    if (host.seen <= 0 && host.priority < 9) continue;
    if (!best || host.priority > best.priority || (host.priority === best.priority && host.seen > best.seen)) best = host;
  }
  if (best === active) return;
  if (active) snapshot(active);
  stop();
  active = best;
  if (!best || !renderer) return;
  best.el.prepend(renderer.domElement);
  best.el.classList.remove("has-poster");
  if (best.act) {
    fit();
    start();
  } else raise(best);
}

function raise(host: Host) {
  if (host.loading || host.act || !renderer || !env) return;
  host.loading = true;
  const gl = renderer;
  const sky = env;
  host
    .load()
    .then((module) => {
      if (!hosts.has(host)) return;
      host.act = module.default({ renderer: gl, tier, reduced, env: sky, emit: host.emit, props: host.props });
      for (const [name, detail] of host.queue) host.act.on?.(name, detail);
      host.queue.length = 0;
      host.el.classList.add("live");
      if (active === host) {
        fit();
        start();
      }
    })
    .catch((error) => {
      console.warn("A scene would not load.", error);
      host.el.classList.add("no-gl");
    })
    .finally(() => (host.loading = false));
}

function listen(host: Host) {
  const el = host.el;
  let downAt = 0;
  let startX = 0;
  let startY = 0;
  const at = (event: PointerEvent) => {
    const box = el.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * 2 - 1, -(((event.clientY - box.top) / box.height) * 2 - 1)] as const;
  };
  const down = (event: PointerEvent) => {
    downAt = performance.now();
    startX = event.clientX;
    startY = event.clientY;
    host.act?.pointer?.("down", ...at(event));
  };
  const move = (event: PointerEvent) => host.act?.pointer?.("move", ...at(event));
  const up = (event: PointerEvent) => {
    host.act?.pointer?.("up", ...at(event));
    if (performance.now() - downAt < 450 && Math.hypot(event.clientX - startX, event.clientY - startY) < 10) host.act?.pointer?.("tap", ...at(event));
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
  };
}

/** Ask for the renderer. `priority` 9 and above takes it at once, in view or not (the full-screen whoosh). */
export function attach(el: HTMLElement, load: Loader, props: Record<string, unknown>, emit: Emit, priority = 0): Handle {
  if (!boot()) {
    el.classList.add("no-gl");
    return { send() {}, detach() {} };
  }
  const host: Host = { el, load, props, emit, priority, seen: priority >= 9 ? 1 : 0, queue: [], off: () => {} };
  host.off = listen(host);
  hosts.add(host);
  watcher ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        for (const other of hosts) if (other.el === entry.target) other.seen = entry.isIntersecting ? entry.intersectionRect.width * entry.intersectionRect.height : 0;
      }
      choose();
    },
    { threshold: [0, 0.15, 0.35, 0.6, 0.85, 1] },
  );
  watcher.observe(el);
  if (priority >= 9) choose();
  return {
    send(name, detail) {
      if (host.act) {
        host.act.on?.(name, detail);
        if (reduced && active === host) {
          stills = 4;
          start();
        }
      } else host.queue.push([name, detail]);
    },
    detach() {
      watcher?.unobserve(el);
      host.off();
      hosts.delete(host);
      if (active === host) {
        stop();
        active = undefined;
        renderer?.domElement.remove();
      }
      host.act?.dispose?.();
      host.act = undefined;
      choose();
    },
  };
}
