"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clink, grunt, thud, tick } from "@/lib/sound";
import { reducedMotion } from "@/lib/stage";

/**
 * The banking hall, before anyone has asked for anything: a vault door that
 * turns under the hand and with the scroll, a clerk who does not care to be
 * tapped, and loose coin on the floor to flick about. The door only opens for
 * a key, which is whatever is pasted into the box beneath it.
 */
export function Hall({ children }: { children: React.ReactNode }) {
  const [nudged, setNudged] = useState(0);
  const nudge = useCallback(() => setNudged((n) => n + 1), []);

  return (
    <>
      <div className="hall-stage">
        <Door onLocked={nudge} />
        <Clerk />
      </div>
      <div className="hall-ask">
        <p className={`hall-hint${nudged ? " nudged" : ""}`} key={nudged}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="7.5" cy="12" r="4" />
            <path d="M11.5 12H21M17 12v3.2M20 12v2.4" />
          </svg>
          <span>Paste a wallet to open your vault</span>
        </p>
        {children}
      </div>
      <Coins />
    </>
  );
}

function Door({ onLocked }: { onLocked: () => void }) {
  const door = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = door.current!;
    const still = reducedMotion();
    let dragged = 0; // degrees put on by hand, and by the spin left in it afterwards
    let speed = 0; // degrees a second
    let held = false;
    let lastAngle = 0;
    let lastTime = 0;
    let effort = 0;
    let moved = 0;
    let shown = NaN;
    let notch = 0;
    let frame = 0;
    let last = 0;
    let rattle = 0;

    const show = () => {
      const turn = dragged + (still ? 0 : window.scrollY * 0.2);
      if (Math.abs(turn - shown) < 0.04) return;
      shown = turn;
      el.style.setProperty("--turn", `${turn.toFixed(2)}deg`);
      const at = Math.floor(turn / 20);
      if (at !== notch) {
        notch = at;
        tick(0.45);
      }
    };

    const locked = () => {
      effort = 0;
      thud(0.7);
      el.classList.remove("locked");
      void el.offsetWidth;
      el.classList.add("locked");
      window.clearTimeout(rattle);
      rattle = window.setTimeout(() => el.classList.remove("locked"), 700);
      onLocked();
    };

    const coast = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!held) {
        dragged += speed * dt;
        speed *= Math.exp(-dt * 1.9);
      }
      show();
      frame = held || Math.abs(speed) > 3 ? requestAnimationFrame(coast) : 0;
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(coast);
    };

    const angle = (event: PointerEvent) => {
      const box = el.getBoundingClientRect();
      return (Math.atan2(event.clientY - (box.top + box.height / 2), event.clientX - (box.left + box.width / 2)) * 180) / Math.PI;
    };
    const down = (event: PointerEvent) => {
      held = true;
      moved = 0;
      speed = 0;
      lastAngle = angle(event);
      lastTime = event.timeStamp;
      el.setPointerCapture(event.pointerId);
      wake();
    };
    const move = (event: PointerEvent) => {
      if (!held) return;
      const now = angle(event);
      let delta = now - lastAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      const dt = (event.timeStamp - lastTime) / 1000;
      dragged += delta;
      moved += Math.abs(delta);
      effort += Math.abs(delta);
      if (dt > 0) speed = speed * 0.6 + (delta / dt) * 0.4;
      lastAngle = now;
      lastTime = event.timeStamp;
      // However far it is turned, it will not open without a key.
      if (effort > 300) locked();
    };
    const up = () => {
      if (!held) return;
      held = false;
      speed = Math.max(-1400, Math.min(1400, speed));
      if (moved < 4) locked();
      wake();
    };
    let queued = 0;
    const scroll = () => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        show();
      });
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    window.addEventListener("scroll", scroll, { passive: true });
    show();
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      window.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(queued);
      window.clearTimeout(rattle);
    };
  }, [onLocked]);

  return (
    <div className="door" ref={door} role="img" aria-label="The vault door. It turns, but it will not open without a wallet.">
      {/* eslint-disable @next/next/no-img-element */}
      <img className="door-frame" src="/art/door-frame.webp" alt="" width={900} height={900} draggable={false} decoding="async" />
      <i className="door-glow" />
      <img className="door-disc" src="/art/door-disc.webp" alt="" width={720} height={720} draggable={false} fetchPriority="high" />
      <img className="door-hub" src="/art/door-hub.webp" alt="" width={220} height={220} draggable={false} />
      <i className="door-light" />
      {/* eslint-enable @next/next/no-img-element */}
    </div>
  );
}

const REMARKS = [
  "Yes?",
  "The door wants a key. Paste a wallet.",
  "Do not tap the staff.",
  "Seventeen Sickles to the Galleon. I do not negotiate.",
  "Your gold is counted. So are your taps.",
  "I said, do not tap the staff.",
  "Mind the brass. It is older than your family.",
];

function Clerk() {
  const [taps, setTaps] = useState(0);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!taps) return;
    setSpeaking(true);
    const quiet = window.setTimeout(() => setSpeaking(false), 3400);
    return () => window.clearTimeout(quiet);
  }, [taps]);

  return (
    <div className="hall-clerk">
      <button
        type="button"
        className="hall-clerk-frame"
        aria-label="The clerk. Tap him at your own risk."
        onClick={() => {
          grunt();
          setTaps((n) => n + 1);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={taps} className={taps ? `react-${taps % 3}` : undefined} src="/art/goblin-s.webp" alt="" width={300} height={373} draggable={false} loading="lazy" />
      </button>
      <p className={`hall-clerk-says${speaking ? " on" : ""}`} role="status" key={taps}>
        {taps ? REMARKS[(taps - 1) % REMARKS.length] : ""}
      </p>
    </div>
  );
}

type Coin = { el: HTMLElement; face: HTMLElement; x: number; y: number; vx: number; vy: number; a: number; f: number; vf: number; held: boolean; down: boolean };

const GRAVITY = 2300;

function Coins() {
  const layer = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(window.innerWidth < 700 ? 7 : 11);
  }, []);

  useEffect(() => {
    const sheet = layer.current;
    const host = sheet?.parentElement?.closest<HTMLElement>(".hall");
    const nodes = Array.from(sheet?.children ?? []) as HTMLElement[];
    if (!sheet || !host || !nodes.length) return;
    const still = reducedMotion();
    let width = host.clientWidth;
    let height = host.clientHeight;
    // The coins live in the hall's coordinates; their layer sits a little way inside it.
    let insetX = 0;
    let insetY = 0;
    const measure = () => {
      const outer = host.getBoundingClientRect();
      const inner = sheet.getBoundingClientRect();
      width = host.clientWidth;
      height = host.clientHeight;
      insetX = inner.left - outer.left;
      insetY = inner.top - outer.top;
    };
    measure();
    const r = nodes[0].offsetWidth / 2;
    const floor = () => height - 30 - r;
    let frame = 0;
    let last = 0;
    let calm = 0;
    let seen = true;

    const coins: Coin[] = nodes.map((el, i) => ({
      el,
      face: el.firstElementChild as HTMLElement,
      x: still ? r + 14 + ((width - 2 * r - 28) * (i + 0.5)) / nodes.length : r + 10 + Math.random() * (width - 2 * r - 20),
      y: still ? floor() : -r - 60 - i * 170 - Math.random() * 80,
      vx: still ? 0 : (Math.random() - 0.5) * 260,
      vy: 0,
      a: Math.random() * 360,
      f: i % 2 ? 180 : 0,
      vf: still ? 0 : 500 + Math.random() * 500,
      held: false,
      down: still,
    }));

    const draw = () => {
      for (const c of coins) {
        c.el.style.transform = `translate3d(${(c.x - r - insetX).toFixed(1)}px,${(c.y - r - insetY).toFixed(1)}px,0) rotate(${c.a.toFixed(1)}deg)`;
        c.face.style.transform = `rotateY(${c.f.toFixed(1)}deg)`;
      }
    };

    const step = (dt: number) => {
      const ground = floor();
      for (const c of coins) {
        if (c.held) continue;
        c.vy += GRAVITY * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.f += c.vf * dt;
        if (c.x < r + 6) {
          c.x = r + 6;
          if (c.vx < -160) clink("gold", 0.5);
          c.vx = Math.abs(c.vx) * 0.55;
        } else if (c.x > width - r - 6) {
          c.x = width - r - 6;
          if (c.vx > 160) clink("gold", 0.5);
          c.vx = -Math.abs(c.vx) * 0.55;
        }
        c.down = false;
        if (c.y > ground) {
          c.y = ground;
          if (c.vy > 260) clink("gold", Math.min(1, c.vy / 1400));
          c.vy = c.vy > 200 ? -c.vy * 0.4 : 0;
          c.vx *= Math.exp(-dt * 2.4);
          c.down = true;
        }
      }
      for (let i = 0; i < coins.length; i++) {
        for (let j = i + 1; j < coins.length; j++) {
          const a = coins[i];
          const b = coins[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const gap = dx * dx + dy * dy;
          if (gap >= 4 * r * r || gap === 0) continue;
          const distance = Math.sqrt(gap);
          const nx = dx / distance;
          const ny = dy / distance;
          const overlap = 2 * r - distance;
          const shareA = a.held ? 0 : b.held ? 1 : 0.5;
          a.x -= nx * overlap * shareA;
          a.y -= ny * overlap * shareA;
          b.x += nx * overlap * (1 - shareA);
          b.y += ny * overlap * (1 - shareA);
          const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (closing < 0) {
            if (closing < -260) clink("gold", Math.min(0.9, -closing / 1500));
            const push = closing * 0.72;
            if (!a.held) {
              a.vx += nx * push;
              a.vy += ny * push;
            }
            if (!b.held) {
              b.vx -= nx * push;
              b.vy -= ny * push;
            }
          }
        }
      }
      for (const c of coins) {
        if (c.held) continue;
        if (c.down) {
          // On the floor a coin rolls, and falls flat on one face or the other.
          c.a += ((c.vx * dt) / r) * 57.3;
          const flat = Math.round(c.f / 180) * 180;
          c.vf *= Math.exp(-dt * 6);
          c.f += (flat - c.f) * Math.min(1, dt * 9);
        } else {
          c.a += c.vx * dt * 0.25;
        }
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      step(dt / 2);
      step(dt / 2);
      draw();
      const moving = coins.some((c) => c.held || !c.down || Math.abs(c.vx) > 6 || Math.abs(c.vy) > 6 || Math.abs(c.f - Math.round(c.f / 180) * 180) > 1);
      calm = moving ? 0 : calm + dt;
      frame = calm < 0.4 && seen ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      calm = 0;
      if (frame || !seen) return;
      last = performance.now();
      frame = requestAnimationFrame(loop);
    };

    const stops: (() => void)[] = [];
    coins.forEach((c) => {
      let trail: { x: number; y: number; t: number }[] = [];
      let travelled = 0;
      const at = (event: PointerEvent) => {
        const box = host.getBoundingClientRect();
        return { x: event.clientX - box.left, y: event.clientY - box.top, t: event.timeStamp };
      };
      const down = (event: PointerEvent) => {
        event.preventDefault();
        c.held = true;
        c.vx = c.vy = 0;
        travelled = 0;
        trail = [at(event)];
        c.el.setPointerCapture(event.pointerId);
        c.el.classList.add("held");
        clink("gold", 0.35);
        wake();
      };
      const move = (event: PointerEvent) => {
        if (!c.held) return;
        const p = at(event);
        const before = trail[trail.length - 1];
        travelled += Math.hypot(p.x - before.x, p.y - before.y);
        c.x = Math.max(r, Math.min(width - r, p.x));
        c.y = Math.max(r, Math.min(floor(), p.y));
        trail.push(p);
        if (trail.length > 5) trail.shift();
      };
      const up = () => {
        if (!c.held) return;
        c.held = false;
        c.el.classList.remove("held");
        if (travelled < 7) {
          // A tap flips it.
          c.vy = -1050 - Math.random() * 350;
          c.vx = (Math.random() - 0.5) * 520;
          c.vf = 1100 + Math.random() * 500;
          tick(0.6);
        } else {
          const first = trail[0];
          const lastPoint = trail[trail.length - 1];
          const dt = Math.max(0.016, (lastPoint.t - first.t) / 1000);
          const cap = (v: number) => Math.max(-3000, Math.min(3000, v));
          c.vx = cap((lastPoint.x - first.x) / dt);
          c.vy = cap((lastPoint.y - first.y) / dt);
          c.vf = Math.min(1600, Math.hypot(c.vx, c.vy) * 0.7);
        }
        wake();
      };
      c.el.addEventListener("pointerdown", down);
      c.el.addEventListener("pointermove", move);
      c.el.addEventListener("pointerup", up);
      c.el.addEventListener("pointercancel", up);
      stops.push(() => {
        c.el.removeEventListener("pointerdown", down);
        c.el.removeEventListener("pointermove", move);
        c.el.removeEventListener("pointerup", up);
        c.el.removeEventListener("pointercancel", up);
      });
    });

    const sized = new ResizeObserver(() => {
      measure();
      draw();
      wake();
    });
    sized.observe(host);
    sized.observe(sheet);
    const watched = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) wake();
    });
    watched.observe(host);

    draw();
    sheet.classList.add("ready");
    const start = window.setTimeout(wake, still ? 0 : 450);
    return () => {
      window.clearTimeout(start);
      cancelAnimationFrame(frame);
      sized.disconnect();
      watched.disconnect();
      stops.forEach((stop) => stop());
    };
  }, [count]);

  return (
    <div className="hall-coins" ref={layer} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="hall-coin">
          <span>
            {/* eslint-disable @next/next/no-img-element */}
            <img src="/art/coin-face.webp" alt="" width={224} height={224} draggable={false} />
            <img src="/art/coin-gold.webp" alt="" width={224} height={224} draggable={false} />
            {/* eslint-enable @next/next/no-img-element */}
          </span>
        </span>
      ))}
    </div>
  );
}
