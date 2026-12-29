/**
 * The cart ride, seen from the cart: a stone tunnel drawn ring by ring on a 2D
 * canvas, torches and vault doors rushing past, and at the end a round door that
 * unlocks and opens onto the page behind. No images, no WebGL.
 */

export type Ride = {
  /** Brake, pull up at the door, unlock it and open it. Resolves once the page behind is fully uncovered. */
  arrive(label: string, hooks?: { onBrake?: () => void; onStop?: () => void; onBolt?: () => void; onOpen?: () => void }): Promise<void>;
  destroy(): void;
};

const CRUISE = 15; // world units a second
const DOOR_AT = 9.5; // how far ahead the door stands when the brakes go on
const STOP_SHORT = 1.75; // how close the cart pulls up

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// The line the track takes through the rock.
const bendX = (s: number) => 1.25 * Math.sin(s * 0.085) + 0.55 * Math.sin(s * 0.21 + 1.3);
const bendY = (s: number) => 0.55 * Math.sin(s * 0.062 + 2.1) + 0.25 * Math.sin(s * 0.17);
const slopeX = (s: number) => 1.25 * 0.085 * Math.cos(s * 0.085) + 0.55 * 0.21 * Math.cos(s * 0.21 + 1.3);
const slopeY = (s: number) => 0.55 * 0.062 * Math.cos(s * 0.062 + 2.1) + 0.25 * 0.17 * Math.cos(s * 0.17);

const FLOOR = 0.62;
const SPRING = -0.32;

export function createRide(canvas: HTMLCanvasElement, cover: HTMLElement, onDepth: (fathoms: number) => void): Ride {
  const ctx = canvas.getContext("2d")!;
  let width = 0;
  let height = 0;
  let focal = 1;
  let frame = 0;
  let alive = true;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    focal = Math.max(width * 0.62, height * 0.56);
  };
  resize();
  window.addEventListener("resize", resize);

  let travelled = 6;
  let speed = CRUISE;
  let last = performance.now();
  let clock = 0;
  let reported = -1;

  type Phase = "ride" | "brake" | "unlock" | "open" | "done";
  let phase: Phase = "ride";
  let phaseStart = 0;
  let doorAt = Infinity;
  let brakeFrom = 0;
  let brakeTime = 1;
  let label = "";
  let wheel = 0;
  let sparks: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  let finish: (() => void) | undefined;
  let hooks: Parameters<Ride["arrive"]>[1] = {};
  let hole = 0;
  let doorCentre = { x: 0, y: 0, r: 0 };

  const motes = Array.from({ length: 34 }, (_, i) => ({ a: hash(i) * Math.PI * 2, r: 0.25 + hash(i + 50) * 0.7, z: hash(i + 90) * 14 }));

  const arch = (cx: number, cy: number, s: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - s, cy + FLOOR * s);
    ctx.lineTo(cx - s, cy + SPRING * s);
    ctx.arc(cx, cy + SPRING * s, s, Math.PI, 0);
    ctx.lineTo(cx + s, cy + FLOOR * s);
    ctx.closePath();
  };

  const project = (s: number) => {
    const z = s - travelled;
    const scale = focal / z;
    const dx = bendX(s) - bendX(travelled) - slopeX(travelled) * z;
    const dy = bendY(s) - bendY(travelled) - slopeY(travelled) * z;
    return { z, scale, x: width / 2 + dx * scale, y: height * 0.46 + dy * scale };
  };

  const glow = (x: number, y: number, radius: number, colour: string) => {
    if (radius < 1.5) return;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };

  const drawDoor = (p: { x: number; y: number; scale: number; z: number }, appear: number) => {
    const s = p.scale;
    const light = Math.min(1, Math.exp(-p.z * 0.07) * 1.25) * appear;
    arch(p.x, p.y, s);
    ctx.fillStyle = `rgb(${Math.round(46 * light)},${Math.round(34 * light)},${Math.round(26 * light)})`;
    ctx.fill();
    // Courses of stone around the door.
    ctx.strokeStyle = `rgba(0,0,0,${0.35 * appear})`;
    ctx.lineWidth = Math.max(1, s * 0.012);
    for (let row = -3; row <= 2; row++) {
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y + row * 0.3 * s);
      ctx.lineTo(p.x + s, p.y + row * 0.3 * s);
      ctx.stroke();
    }
    const cx = p.x;
    const cy = p.y - 0.2 * s;
    const r = 0.74 * s;
    doorCentre = { x: cx, y: cy, r };
    const face = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
    face.addColorStop(0, `rgba(${Math.round(190 * light)},${Math.round(146 * light)},${Math.round(72 * light)},1)`);
    face.addColorStop(0.55, `rgba(${Math.round(120 * light)},${Math.round(84 * light)},${Math.round(34 * light)},1)`);
    face.addColorStop(1, `rgba(${Math.round(52 * light)},${Math.round(34 * light)},${Math.round(14 * light)},1)`);
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.strokeStyle = `rgba(${Math.round(30 * light)},${Math.round(20 * light)},${Math.round(8 * light)},1)`;
    ctx.stroke();
    for (const ring of [0.86, 0.6]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * ring, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1, r * 0.022);
      ctx.strokeStyle = `rgba(255,226,150,${0.32 * light})`;
      ctx.stroke();
    }
    // Rivets, and the bolts that draw back as the wheel turns.
    const drawn = phase === "unlock" || phase === "open" || phase === "done" ? Math.min(1, (clock - phaseStart) / 0.5) : 0;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const isBolt = i % 3 === 0;
      const at = r * (isBolt ? 0.93 - drawn * 0.1 : 0.73);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * at, cy + Math.sin(angle) * at, r * (isBolt ? 0.05 : 0.028), 0, Math.PI * 2);
      ctx.fillStyle = isBolt ? `rgba(${Math.round(60 * light)},${Math.round(44 * light)},${Math.round(30 * light)},1)` : `rgba(255,230,160,${0.55 * light})`;
      ctx.fill();
    }
    // The wheel.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wheel);
    ctx.strokeStyle = `rgba(${Math.round(244 * light)},${Math.round(206 * light)},${Math.round(120 * light)},1)`;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1.5, r * 0.05);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * r * 0.08, Math.sin(angle) * r * 0.08);
      ctx.lineTo(Math.cos(angle) * r * 0.44, Math.sin(angle) * r * 0.44);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * r * 0.46, Math.sin(angle) * r * 0.46, r * 0.04, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Where the cart has stopped.
    if (label && r > 60) {
      const size = Math.max(13, Math.min(r * 0.15, 34));
      ctx.font = `400 ${size}px "Pirata One", Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(20,12,4,${0.7 * light})`;
      ctx.fillText(label, cx, cy + r * 0.66 + 1.5);
      ctx.fillStyle = `rgba(255,236,180,${0.95 * light})`;
      ctx.fillText(label, cx, cy + r * 0.66);
    }
  };

  const draw = (now: number) => {
    if (!alive) return;
    frame = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;

    if (phase === "ride") {
      travelled += speed * dt;
    } else if (phase === "brake") {
      const t = Math.min(1, (clock - phaseStart) / brakeTime);
      const eased = 1 - Math.pow(1 - t, 3);
      travelled = brakeFrom + (doorAt - STOP_SHORT - brakeFrom) * eased;
      speed = CRUISE * Math.pow(1 - t, 2);
      if (t < 0.85 && Math.random() < 0.9) {
        for (const side of [-1, 1]) {
          sparks.push({ x: width / 2 + side * width * (0.2 + Math.random() * 0.06), y: height * 0.9, vx: side * (40 + Math.random() * 160), vy: -(60 + Math.random() * 220), life: 0.25 + Math.random() * 0.3 });
        }
      }
      if (t >= 1) {
        phase = "unlock";
        phaseStart = clock;
        speed = 0;
        hooks?.onStop?.();
      }
    } else if (phase === "unlock") {
      const t = Math.min(1, (clock - phaseStart) / 0.62);
      const before = wheel;
      wheel = (1 - Math.pow(1 - t, 3)) * Math.PI * 2.4;
      if (Math.floor(wheel / 0.9) !== Math.floor(before / 0.9)) hooks?.onBolt?.();
      if (t >= 1) {
        phase = "open";
        phaseStart = clock;
        hooks?.onOpen?.();
      }
    } else if (phase === "open") {
      const t = Math.min(1, (clock - phaseStart) / 0.7);
      const eased = t * t * (3 - 2 * t);
      hole = eased * (Math.hypot(width, height) * 0.62);
      const mask = `radial-gradient(circle at ${doorCentre.x.toFixed(1)}px ${doorCentre.y.toFixed(1)}px, transparent ${Math.max(0, hole - 1).toFixed(1)}px, #000 ${(hole + 1).toFixed(1)}px)`;
      cover.style.setProperty("-webkit-mask-image", mask);
      cover.style.setProperty("mask-image", mask);
      if (t >= 1) {
        phase = "done";
        finish?.();
      }
    }

    const fathoms = Math.floor((travelled - 6) * 1.6);
    if (fathoms !== reported) {
      reported = fathoms;
      onDepth(fathoms);
    }

    // The cart rattles more the faster it goes.
    const rattle = Math.min(1, speed / CRUISE);
    const shakeX = (Math.sin(clock * 37) + Math.sin(clock * 61.3)) * 1.6 * rattle;
    const shakeY = (Math.sin(clock * 43.7) + Math.sin(clock * 71.1)) * 2.2 * rattle;
    const roll = (slopeX(travelled + 3) - slopeX(travelled)) * 1.4 * rattle;

    ctx.fillStyle = "#030201";
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
    ctx.rotate(roll);
    ctx.translate(-width / 2, -height / 2);

    const first = Math.ceil(travelled + 0.32);
    const lastRing = Math.min(first + 44, Math.floor(doorAt));
    let previous: { x: number; y: number; scale: number } | null = null;
    for (let k = first; k <= lastRing; k++) {
      const p = project(k);
      if (k >= doorAt) {
        drawDoor(p, Math.min(1, (clock - phaseStart) / 0.3 + 0.15));
        break;
      }
      // Lamplight falls off into the dark ahead, and the walls beside the cart sit in its shadow.
      const fog = Math.exp(-p.z * 0.085) * Math.min(1, 0.42 + p.z * 0.13);
      const torch = k % 4 === 0;
      const nearTorch = torch || (k + 1) % 4 === 0 || (k - 1) % 4 === 0;
      const tone = (0.8 + hash(k) * 0.4) * fog * (nearTorch ? 1.5 : 1);
      const warm = nearTorch ? 26 * fog : 0;
      arch(p.x, p.y, p.scale);
      ctx.fillStyle = `rgb(${Math.round(Math.min(255, 38 * tone + warm))},${Math.round(27 * tone + warm * 0.45)},${Math.round(18 * tone)})`;
      ctx.fill();
      // The joint between one course of stone and the next.
      ctx.lineWidth = Math.max(1, p.scale * 0.014);
      ctx.strokeStyle = `rgba(0,0,0,${0.5 * Math.min(1, fog * 2)})`;
      ctx.stroke();
      // The trackbed, darker than the walls.
      const beyond = project(k + 1);
      const bedTop = beyond.y + FLOOR * beyond.scale;
      const bedBottom = p.y + FLOOR * p.scale;
      if (bedBottom > bedTop) {
        ctx.fillStyle = `rgb(${Math.round(15 * tone)},${Math.round(10 * tone)},${Math.round(7 * tone)})`;
        ctx.fillRect(p.x - p.scale, bedTop, p.scale * 2, bedBottom - bedTop + 0.5);
      }

      // A carved rib where the torches hang.
      if (torch) {
        arch(p.x, p.y, p.scale * 0.985);
        ctx.lineWidth = Math.max(1, p.scale * 0.045);
        ctx.strokeStyle = `rgba(${Math.round(96 * fog)},${Math.round(70 * fog)},${Math.round(44 * fog)},1)`;
        ctx.stroke();
      }
      // Sleepers and rails.
      const floorY = p.y + FLOOR * p.scale;
      ctx.strokeStyle = `rgba(${Math.round(30 * fog)},${Math.round(18 * fog)},${Math.round(10 * fog)},1)`;
      ctx.lineWidth = Math.max(1, p.scale * 0.05);
      ctx.beginPath();
      ctx.moveTo(p.x - 0.62 * p.scale, floorY);
      ctx.lineTo(p.x + 0.62 * p.scale, floorY);
      ctx.stroke();
      if (previous) {
        const shine = Math.min(1, fog * 1.6);
        ctx.strokeStyle = `rgba(${Math.round(232 * shine)},${Math.round(186 * shine)},${Math.round(96 * shine)},1)`;
        ctx.lineWidth = Math.max(1, Math.min(7, previous.scale * 0.02));
        for (const side of [-0.44, 0.44]) {
          ctx.beginPath();
          ctx.moveTo(previous.x + side * previous.scale, previous.y + FLOOR * previous.scale);
          ctx.lineTo(p.x + side * p.scale, floorY);
          ctx.stroke();
        }
      }
      // A vault door set into the wall, and now and then a little spilled gold.
      if (k % 4 === 2) {
        const side = hash(k + 7) > 0.5 ? 1 : -1;
        ctx.beginPath();
        ctx.ellipse(p.x + side * 0.975 * p.scale, p.y + 0.14 * p.scale, p.scale * 0.045, p.scale * 0.36, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${Math.round(214 * fog)},${Math.round(160 * fog)},${Math.round(62 * fog)},1)`;
        ctx.fill();
      }
      if (k % 6 === 3) {
        const side = hash(k + 3) > 0.5 ? 1 : -1;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.arc(p.x + side * (0.72 + hash(k * 9 + i) * 0.2) * p.scale, floorY - hash(k * 5 + i) * 0.06 * p.scale, Math.max(0.8, p.scale * 0.022), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${Math.round(255 * fog)},${Math.round(206 * fog)},${Math.round(96 * fog)},1)`;
          ctx.fill();
        }
      }
      if (torch) {
        ctx.globalCompositeOperation = "lighter";
        const flicker = 0.75 + 0.25 * Math.sin(clock * 17 + k);
        for (const side of [-0.9, 0.9]) {
          const tx = p.x + side * p.scale;
          const ty = p.y - 0.2 * p.scale;
          glow(tx, ty, p.scale * 0.75, `rgba(255,160,50,${0.62 * Math.min(1, fog * 1.5) * flicker})`);
          glow(tx, ty, p.scale * 0.12, `rgba(255,236,170,${0.95 * fog})`);
        }
        ctx.globalCompositeOperation = "source-over";
      }
      previous = p;
    }

    // Dust in the lantern light.
    ctx.strokeStyle = "rgba(255,220,160,0.5)";
    for (const mote of motes) {
      mote.z -= speed * dt;
      if (mote.z < 0.4) mote.z += 14;
      const scale = focal / mote.z;
      const x = width / 2 + Math.cos(mote.a) * mote.r * scale;
      const y = height * 0.46 + Math.sin(mote.a) * mote.r * 0.8 * scale;
      const streak = Math.min(26, (speed * 0.014 * scale) / mote.z);
      ctx.globalAlpha = Math.min(0.5, 1.6 / mote.z);
      ctx.lineWidth = Math.max(0.6, scale * 0.004);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(mote.a) * streak, y + Math.sin(mote.a) * streak);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // The front of the cart, and its lantern.
    const lip = Math.max(54, height * 0.13);
    const bounceY = shakeY * 1.6;
    ctx.save();
    ctx.translate(shakeX * 1.4, bounceY);
    ctx.globalCompositeOperation = "lighter";
    glow(width / 2, height, Math.max(width, height) * 0.62, "rgba(255,170,80,0.13)");
    ctx.globalCompositeOperation = "source-over";
    const iron = ctx.createLinearGradient(0, height - lip, 0, height);
    iron.addColorStop(0, "#3a2a1c");
    iron.addColorStop(0.18, "#1d140d");
    iron.addColorStop(1, "#070403");
    ctx.fillStyle = iron;
    ctx.beginPath();
    ctx.moveTo(-10, height + 20);
    ctx.lineTo(width * 0.06, height - lip * 0.7);
    ctx.quadraticCurveTo(width * 0.5, height - lip * 1.25, width * 0.94, height - lip * 0.7);
    ctx.lineTo(width + 10, height + 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#c9973f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(width * 0.06, height - lip * 0.7);
    ctx.quadraticCurveTo(width * 0.5, height - lip * 1.25, width * 0.94, height - lip * 0.7);
    ctx.stroke();
    ctx.fillStyle = "#e6c27a";
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const rx = width * (0.06 + 0.88 * t);
      const ry = height - lip * (0.7 + 0.55 * 4 * t * (1 - t) * 0.5) + 12;
      ctx.beginPath();
      ctx.arc(rx, ry, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    const sway = Math.sin(clock * 5.2) * 0.12 * rattle + roll * 2;
    const hookX = width * 0.16;
    const hookY = height - lip * 1.9;
    ctx.strokeStyle = "#2a1c10";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hookX - 14, height - lip * 0.6);
    ctx.lineTo(hookX - 14, hookY);
    ctx.lineTo(hookX, hookY);
    ctx.stroke();
    ctx.translate(hookX, hookY);
    ctx.rotate(sway);
    ctx.globalCompositeOperation = "lighter";
    glow(0, 26, 90, "rgba(255,190,90,0.5)");
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#2a1c10";
    ctx.fillRect(-11, 8, 22, 5);
    ctx.fillRect(-11, 40, 22, 5);
    ctx.fillStyle = "#ffd98a";
    ctx.fillRect(-8, 13, 16, 27);
    ctx.fillStyle = "#fff6d8";
    ctx.beginPath();
    ctx.ellipse(0, 28, 3.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2a1c10";
    ctx.lineWidth = 2;
    ctx.strokeRect(-8, 13, 16, 27);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 8);
    ctx.stroke();
    ctx.restore();

    // Sparks off the wheels when the brakes bite.
    if (sparks.length) {
      ctx.globalCompositeOperation = "lighter";
      sparks = sparks.filter((spark) => {
        spark.life -= dt;
        spark.vy += 520 * dt;
        spark.x += spark.vx * dt;
        spark.y += spark.vy * dt;
        ctx.fillStyle = `rgba(255,${180 + Math.round(Math.random() * 60)},90,${Math.max(0, spark.life * 2.6)})`;
        ctx.fillRect(spark.x, spark.y, 2.4, 2.4);
        return spark.life > 0;
      });
      ctx.globalCompositeOperation = "source-over";
    }

    // The dark at the edges of the lamplight.
    const vignette = ctx.createRadialGradient(width / 2, height * 0.48, Math.min(width, height) * 0.3, width / 2, height * 0.48, Math.max(width, height) * 0.75);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.9)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    // Light spilling out of the door as it opens.
    if (phase === "open" && hole > 2) {
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(255,214,130,0.85)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(doorCentre.x, doorCentre.y, hole + 3, 0, Math.PI * 2);
      ctx.stroke();
      glow(doorCentre.x, doorCentre.y, hole * 1.5 + 60, "rgba(255,190,90,0.22)");
      ctx.globalCompositeOperation = "source-over";
    }
  };
  frame = requestAnimationFrame(draw);

  return {
    arrive(where, callbacks = {}) {
      if (phase !== "ride") return Promise.resolve();
      label = where;
      hooks = callbacks;
      doorAt = Math.ceil(travelled + DOOR_AT);
      brakeFrom = travelled;
      // Chosen so the cart's speed carries over smoothly into the braking curve.
      brakeTime = (3 * (doorAt - STOP_SHORT - brakeFrom)) / CRUISE;
      phase = "brake";
      phaseStart = clock;
      hooks?.onBrake?.();
      return new Promise<void>((resolve) => {
        finish = resolve;
      });
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    },
  };
}
