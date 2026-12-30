"use client";
/** Every sound on the Row, played by hand with WebAudio. Nothing exists until somebody has tapped the page and turned sound on. */
import { getState, onStreet, subscribe, type StreetEvent } from "./store";

type Name = Extract<StreetEvent, { type: "sound" }>["name"] | "burn";
type Band = { ctx: AudioContext; out: GainNode; noise: AudioBuffer };

/** Two seconds of soft noise, reused by the wind, the fire and every whoosh. */
function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = last * 0.86 + (Math.random() * 2 - 1) * 0.3;
    data[i] = last;
  }
  // Blend the end into the start so the loop has no click.
  const fade = 2000;
  for (let i = 0; i < fade; i++) {
    const t = i / fade, at = data.length - fade + i;
    data[at] = data[at] * (1 - t) + data[i] * t;
  }
  return buffer;
}

/** One note with a quick start and a natural fade. */
function note({ ctx, out }: Band, at: number, from: number, to: number, length: number, loud: number, type: OscillatorType = "sine", attack = 0.004) {
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.8);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.onended = () => gain.disconnect();
  osc.start(at);
  osc.stop(at + length + 0.02);
}
function breath({ ctx, out, noise }: Band, at: number, low: number, high: number, length: number, loud: number) {
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = noise;
  src.loop = true;
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(low, at);
  filter.frequency.exponentialRampToValueAtTime(high, at + length * 0.45);
  filter.frequency.exponentialRampToValueAtTime(low, at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + length * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(gain).connect(out);
  src.onended = () => { filter.disconnect(); gain.disconnect(); };
  src.start(at, Math.random());
  src.stop(at + length + 0.02);
}

const BELLS = [1047, 1319, 1568, 1760, 2093, 2637];
function clink(b: Band, at: number, pitch: number, loud: number) {
  // Uneven partials are what make metal sound like metal.
  for (const [ratio, level, length] of [[1, 1, 0.42], [1.52, 0.6, 0.3], [2.76, 0.35, 0.16]]) note(b, at, 1980 * pitch * ratio, 1980 * pitch * ratio, length, loud * level);
}
function hoot(b: Band, at: number, loud: number) {
  for (const [wait, length] of [[0, 0.22], [0.32, 0.5]]) {
    note(b, at + wait, 410, 330, length, loud, "sine", 0.05);
    note(b, at + wait, 822, 662, length * 0.8, loud * 0.14, "sine", 0.05);
  }
}
/** `size` runs from 0 to 1 and only matters for burns. */
function play(b: Band, name: Name, size: number) {
  const t = b.ctx.currentTime + 0.01, off = 0.97 + Math.random() * 0.06;
  if (name === "tap") note(b, t, 560 * off, 300, 0.09, 0.24, "triangle");
  if (name === "coin") { clink(b, t, off, 0.2); clink(b, t + 0.09, off * 1.19, 0.16); }
  if (name === "sparkle") BELLS.forEach((f, i) => note(b, t + i * 0.055, f * off, f * off, 0.45, 0.1, "triangle"));
  if (name === "hoot") hoot(b, t, 0.26);
  if (name === "whoosh") breath(b, t, 260, 1500, 0.75, 0.9);
  if (name === "burn") {
    breath(b, t, 180, 2200, 1 + size, 0.7);
    note(b, t, 120, 46, 0.9 + size * 0.6, 0.3, "sine", 0.03);
    const coins = 3 + Math.round(size * 6);
    for (let i = 0; i < coins; i++) clink(b, t + 0.1 + i * 0.085, 0.8 + ((i * 5) % 7) * 0.08, 0.1);
    BELLS.forEach((f, i) => note(b, t + 0.75 + size * 0.4 + i * 0.07, f, f, 0.8, 0.08, "triangle"));
  }
}

/** Night air, a warm hum far away, and now and then a cricket or an owl over the roofs. */
function ambience(b: Band): () => void {
  const { ctx, out, noise } = b, wind = ctx.createBufferSource(), low = ctx.createBiquadFilter(), windGain = ctx.createGain(), sway = ctx.createOscillator(), depth = ctx.createGain(), hum = ctx.createGain();
  wind.buffer = noise;
  wind.loop = true;
  low.type = "lowpass";
  low.frequency.value = 420;
  windGain.gain.value = 0.03;
  sway.frequency.value = 0.07;
  depth.gain.value = 0.014;
  hum.gain.value = 0.006;
  wind.connect(low).connect(windGain).connect(out);
  sway.connect(depth).connect(windGain.gain);
  hum.connect(out);
  const tones = [131, 196.4, 262.5].map((f) => { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(hum); return o; });
  const all = [wind, sway, ...tones];
  for (const n of all) n.start();
  let timer = 0;
  const later = () => {
    timer = window.setTimeout(() => {
      if (ctx.state === "running") {
        const t = ctx.currentTime + 0.02;
        if (Math.random() < 0.25) hoot(b, t, 0.022);
        else for (let i = 0; i < 6; i++) note(b, t + i * 0.075 + (i > 2 ? 0.2 : 0), 4300, 4200, 0.05, 0.006, "sine", 0.012);
      }
      later();
    }, 6000 + Math.random() * 11000);
  };
  later();
  return () => { window.clearTimeout(timer); for (const n of all) n.stop(); };
}

const LOUD = 0.6;
/** Starts listening. Returns a function that stops everything and lets go of the audio device. */
export function startSound(): () => void {
  if (typeof window === "undefined" || typeof AudioContext === "undefined") return () => {};
  let band: Band | null = null, hush: (() => void) | null = null, stopped = false, sleeping = 0;
  let touched = navigator.userActivation?.hasBeenActive ?? false;
  const last = new Map<Name, number>();

  const sync = () => {
    const on = getState().sound && !document.hidden && !stopped;
    window.clearTimeout(sleeping);
    if (on && touched && !band) {
      const ctx = new AudioContext({ latencyHint: "interactive" }), out = ctx.createGain(), soft = ctx.createDynamicsCompressor();
      out.gain.value = 0;
      out.connect(soft).connect(ctx.destination);
      band = { ctx, out, noise: makeNoise(ctx) };
      hush = ambience(band);
    }
    if (!band) return;
    const { ctx, out } = band;
    if (on) void ctx.resume().catch(() => {});
    out.gain.cancelScheduledValues(ctx.currentTime);
    out.gain.setTargetAtTime(on ? LOUD : 0, ctx.currentTime, on ? 0.25 : 0.06);
    // Once faded, the whole engine sleeps and costs nothing.
    if (!on) sleeping = window.setTimeout(() => void ctx.suspend().catch(() => {}), 400);
  };
  const touch = () => {
    touched = true;
    if (getState().sound && band?.ctx.state !== "running") sync();
  };
  const hear = (name: Name, size = 0) => {
    if (!band || !getState().sound || band.ctx.state !== "running") return;
    const now = band.ctx.currentTime;
    if (now - (last.get(name) ?? -1) < 0.12) return;
    last.set(name, now);
    play(band, name, size);
  };
  const offStreet = onStreet((e) => {
    if (e.type === "sound") hear(e.name);
    if (e.type === "owl") hear("hoot");
    // Five thousand coins is a small fire; three million is the biggest on the Row.
    if (e.type === "burn") hear("burn", Math.min(1, Math.max(0, Math.log10(e.amount / 5000) / 2.8)));
  });
  let was = getState().sound;
  const offStore = subscribe(() => {
    const { sound } = getState();
    if (sound !== was) { was = sound; sync(); }
  });
  const gestures = ["pointerup", "keydown", "touchend"] as const;
  for (const g of gestures) window.addEventListener(g, touch, { passive: true, capture: true });
  document.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    stopped = true;
    window.clearTimeout(sleeping);
    offStreet();
    offStore();
    for (const g of gestures) window.removeEventListener(g, touch, { capture: true });
    document.removeEventListener("visibilitychange", sync);
    hush?.();
    void band?.ctx.close().catch(() => {});
    band = null;
  };
}
