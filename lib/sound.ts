/**
 * The bank's noises, made on the spot with Web Audio: nothing is downloaded.
 * Silent until the visitor turns the sound on, and silent again if they turn it off.
 */
type Metal = "gold" | "silver" | "bronze";

const KEY = "galleon-sound";
const listeners = new Set<(on: boolean) => void>();

let on = false;
let unlocked = false;
let context: AudioContext | null = null;
let master: GainNode | null = null;
let hiss: AudioBuffer | null = null;
let lastClink = 0;

export const soundOn = () => on;

export function watchSound(listener: (on: boolean) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Restore the visitor's choice. Audio itself still waits for their first tap, as browsers require. */
export function restoreSound() {
  try {
    on = window.localStorage.getItem(KEY) === "1";
  } catch {
    on = false;
  }
  if (on) {
    const unlock = () => {
      unlocked = true;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock);
  }
  for (const listener of listeners) listener(on);
}

/** Call from a click or key press. */
export function setSound(next: boolean) {
  on = next;
  unlocked = true;
  try {
    window.localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    /* private mode: the choice lasts for this visit */
  }
  if (!next && context) context.suspend().catch(() => {});
  for (const listener of listeners) listener(on);
  if (next) clink("gold");
}

function audio(): { c: AudioContext; out: GainNode; t: number } | null {
  if (!on || !unlocked || typeof window === "undefined") return null;
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.55;
    master.connect(context.destination);
  }
  if (context.state === "suspended") context.resume().catch(() => {});
  return { c: context, out: master!, t: context.currentTime };
}

function noise(c: AudioContext): AudioBuffer {
  if (!hiss) {
    hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = hiss.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Brown-ish noise: white noise run through a leaky integrator.
      last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
      data[i] = last * 4.5 + (Math.random() * 2 - 1) * 0.25;
    }
  }
  return hiss;
}

function ping(c: AudioContext, out: AudioNode, t: number, freq: number, peak: number, decay: number, type: OscillatorType = "sine") {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + decay + 0.02);
}

function burst(c: AudioContext, out: AudioNode, t: number, kind: BiquadFilterType, from: number, to: number, peak: number, length: number) {
  const source = c.createBufferSource();
  source.buffer = noise(c);
  const filter = c.createBiquadFilter();
  filter.type = kind;
  filter.Q.value = kind === "bandpass" ? 1.4 : 0.7;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(t, Math.random() * 1.5);
  source.stop(t + length + 0.03);
}

const PITCH: Record<Metal, number> = { gold: 2350, silver: 3150, bronze: 1780 };

/** One coin landing on others. */
export function clink(metal: Metal = "gold", volume = 1) {
  const a = audio();
  if (!a) return;
  // A poured purse lands faster than it should be heard.
  if (a.t - lastClink < 0.032) return;
  lastClink = a.t;
  const base = PITCH[metal] * (0.9 + Math.random() * 0.2);
  ping(a.c, a.out, a.t, base, 0.2 * volume, 0.2);
  ping(a.c, a.out, a.t, base * 1.483, 0.13 * volume, 0.15);
  ping(a.c, a.out, a.t, base * 2.71, 0.08 * volume, 0.1);
  ping(a.c, a.out, a.t, base * 4.13, 0.04 * volume, 0.06);
  burst(a.c, a.out, a.t, "highpass", 5200, 4200, 0.08 * volume, 0.02);
}

/** A stamp or a seal coming down on the desk. */
export function thud(volume = 1) {
  const a = audio();
  if (!a) return;
  const osc = a.c.createOscillator();
  const gain = a.c.createGain();
  osc.frequency.setValueAtTime(150, a.t);
  osc.frequency.exponentialRampToValueAtTime(42, a.t + 0.17);
  gain.gain.setValueAtTime(0.9 * volume, a.t);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.t + 0.3);
  osc.connect(gain).connect(a.out);
  osc.start(a.t);
  osc.stop(a.t + 0.33);
  burst(a.c, a.out, a.t, "lowpass", 900, 180, 0.5 * volume, 0.09);
}

/** A ratchet tooth, a bolt, a wheel on a rail joint. */
export function tick(volume = 1) {
  const a = audio();
  if (!a) return;
  burst(a.c, a.out, a.t, "bandpass", 2300, 1500, 0.3 * volume, 0.025);
}

/** The scale's bell when the pans come to rest. */
export function ding() {
  const a = audio();
  if (!a) return;
  ping(a.c, a.out, a.t, 1318, 0.16, 0.9);
  ping(a.c, a.out, a.t, 1976, 0.08, 0.7);
  ping(a.c, a.out, a.t, 2637, 0.04, 0.5);
}

/** Iron wheels locking on iron rails. */
export function screech() {
  const a = audio();
  if (!a) return;
  burst(a.c, a.out, a.t, "bandpass", 3400, 1500, 0.16, 0.7);
  burst(a.c, a.out, a.t, "bandpass", 5200, 2600, 0.07, 0.55);
}

/** A very large door, deciding to open. */
export function groan() {
  const a = audio();
  if (!a) return;
  const osc = a.c.createOscillator();
  const filter = a.c.createBiquadFilter();
  const gain = a.c.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(64, a.t);
  osc.frequency.linearRampToValueAtTime(48, a.t + 0.7);
  filter.type = "lowpass";
  filter.frequency.value = 320;
  gain.gain.setValueAtTime(0.0001, a.t);
  gain.gain.exponentialRampToValueAtTime(0.28, a.t + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.t + 0.75);
  osc.connect(filter).connect(gain).connect(a.out);
  osc.start(a.t);
  osc.stop(a.t + 0.8);
}

/** The cart on its rails. Returns a function that brings it to a halt. */
export function rumble(): () => void {
  const a = audio();
  if (!a) return () => {};
  const { c, out } = a;
  const source = c.createBufferSource();
  source.buffer = noise(c);
  source.loop = true;
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 240;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, a.t);
  gain.gain.exponentialRampToValueAtTime(0.9, a.t + 0.4);
  source.connect(filter).connect(gain).connect(out);
  source.start();
  let beat = 0;
  const joints = window.setInterval(() => {
    const now = audio();
    if (!now) return;
    beat++;
    burst(now.c, now.out, now.t, "bandpass", 820, 520, 0.2, 0.04);
    burst(now.c, now.out, now.t + 0.075, "bandpass", 700, 460, 0.14, 0.04);
    if (beat % 3 === 0) ping(now.c, now.out, now.t, 2100 + Math.random() * 900, 0.03, 0.12);
  }, 260);
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(joints);
    const t = c.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    source.stop(t + 0.55);
  };
}

/** The clerk, disturbed at his ledger. */
export function grunt() {
  const a = audio();
  if (!a) return;
  const osc = a.c.createOscillator();
  const filter = a.c.createBiquadFilter();
  const gain = a.c.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(150 + Math.random() * 30, a.t);
  osc.frequency.exponentialRampToValueAtTime(92, a.t + 0.2);
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(620, a.t);
  filter.frequency.exponentialRampToValueAtTime(340, a.t + 0.2);
  filter.Q.value = 2.2;
  gain.gain.setValueAtTime(0.0001, a.t);
  gain.gain.exponentialRampToValueAtTime(0.5, a.t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.t + 0.24);
  osc.connect(filter).connect(gain).connect(a.out);
  osc.start(a.t);
  osc.stop(a.t + 0.27);
}

/** A rising run of little bells: magic landing on something. */
export function sparkle() {
  const a = audio();
  if (!a) return;
  [1760, 2217, 2637, 3520, 4186].forEach((freq, i) => ping(a.c, a.out, a.t + i * 0.045, freq * (0.98 + Math.random() * 0.04), 0.09, 0.28));
}

/** The rush of the green flames. */
export function whoosh() {
  const a = audio();
  if (!a) return;
  burst(a.c, a.out, a.t, "bandpass", 260, 2600, 0.5, 0.9);
  burst(a.c, a.out, a.t + 0.05, "highpass", 1800, 6000, 0.12, 0.8);
}

/** A cork leaving a bottle. Each bottle is pitched a little higher than the last. */
export function pop(step = 0) {
  const a = audio();
  if (!a) return;
  const osc = a.c.createOscillator();
  const gain = a.c.createGain();
  const from = 420 + step * 55;
  osc.frequency.setValueAtTime(from, a.t);
  osc.frequency.exponentialRampToValueAtTime(from * 2.4, a.t + 0.07);
  gain.gain.setValueAtTime(0.0001, a.t);
  gain.gain.exponentialRampToValueAtTime(0.3, a.t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.t + 0.12);
  osc.connect(gain).connect(a.out);
  osc.start(a.t);
  osc.stop(a.t + 0.14);
  burst(a.c, a.out, a.t, "highpass", 3000, 5000, 0.07, 0.03);
}

/** Something heavy dropping into a full cauldron. */
export function plop() {
  const a = audio();
  if (!a) return;
  const osc = a.c.createOscillator();
  const gain = a.c.createGain();
  osc.frequency.setValueAtTime(520, a.t);
  osc.frequency.exponentialRampToValueAtTime(140, a.t + 0.16);
  gain.gain.setValueAtTime(0.0001, a.t);
  gain.gain.exponentialRampToValueAtTime(0.4, a.t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, a.t + 0.3);
  osc.connect(gain).connect(a.out);
  osc.start(a.t);
  osc.stop(a.t + 0.32);
  burst(a.c, a.out, a.t + 0.02, "bandpass", 900, 2400, 0.12, 0.2);
}

/** The Hat has decided. */
export function fanfare() {
  const a = audio();
  if (!a) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    ping(a.c, a.out, a.t + i * 0.1, freq, 0.16, i === 3 ? 0.7 : 0.22, "triangle");
    ping(a.c, a.out, a.t + i * 0.1, freq * 2, 0.05, 0.2);
  });
}

/** The Hat thinking it over. */
export function hmm() {
  const a = audio();
  if (!a) return;
  ping(a.c, a.out, a.t, 150, 0.16, 0.5, "triangle");
  ping(a.c, a.out, a.t + 0.02, 226, 0.07, 0.45);
}
