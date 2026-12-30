/** The vector wizard: same bodies, hair, faces and wardrobe as the 3D avatar, as one SVG group. */
import { GUILD_COLORS } from "@/lib/items";
import { BODIES, FACES, HAIRS, HAIR_COLORS, ROBE_COLORS, SKINS, type Look, type Outfit } from "@/lib/look";
import { badgeArt, hatArt, petArt, wandArt } from "./gear";
import { Ink, d, lineOf, mix, move, star, twinkle } from "./ink";

type Body = { rx: number; ry: number; torso: number; sh: number; hem: number; leg: number; size: number };
const SHAPES: Record<(typeof BODIES)[number], Body> = {
  round: { rx: 94, ry: 78, torso: 138, sh: 62, hem: 106, leg: 16, size: 1.12 },
  tall: { rx: 70, ry: 80, torso: 166, sh: 47, hem: 80, leg: 44, size: 0.98 },
  tiny: { rx: 92, ry: 82, torso: 104, sh: 46, hem: 78, leg: 14, size: 1.18 },
  sturdy: { rx: 76, ry: 80, torso: 160, sh: 80, hem: 108, leg: 30, size: 1.02 },
};
const TRIMS = ["#ffc53d", "#ffd98a", "#ffe9c4", "#5a2f8e", "#ffc27a", "#ffe27a"];
const BOOTS = ["#8a4a2b", "#c4553f", "#4a5fb0", "#6b3f7a", "#a8443f", "#8a5a2c"];
const GOLD = "#ffc53d";
const wire = (p: string, c: string, w: number, more = "") => `<path d="${p}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

/** Feet at the origin. Roughly 420 tall and 460 wide with everything on. */
export function wizardArt(k: Ink, look: Look, outfit: Outfit): string {
  const b = SHAPES[BODIES[look.body]], { rx, ry, sh, hem } = b;
  const hemY = -b.leg - 16, shY = hemY - b.torso, headY = shY - ry + 20;
  const skin = SKINS[look.skin], hair = HAIR_COLORS[look.hairColor], style = HAIRS[look.hair], face = FACES[look.face];
  const guild = outfit.guild ? GUILD_COLORS[outfit.guild] : undefined;
  const kind = outfit.robe === "robe-plum" ? "plum" : outfit.robe === "robe-tidesilk" ? "tide" : outfit.robe === "robe-aurum" ? "aurum" : "starter";
  const main = kind === "plum" ? "#8a2fa3" : kind === "tide" ? "#1794b8" : kind === "aurum" ? "#f5a524" : ROBE_COLORS[look.robe];
  const trim = guild?.[0] ?? (kind === "plum" ? "#fff0d2" : kind === "tide" ? "#d8fff2" : kind === "aurum" ? "#ffe27a" : TRIMS[look.robe]);
  const boot = kind === "aurum" ? "#8f2f3f" : kind === "tide" ? "#1d5a8a" : kind === "plum" ? "#c46a3a" : BOOTS[look.robe];

  /* Robe */
  const bell = d`M${-sh * 0.5} ${shY - 4}Q${-sh * 1.04} ${shY} ${-sh * 1.06} ${shY + 28}C${-sh * 1.12} ${shY + b.torso * 0.5} ${-hem * 0.96} ${hemY - 46} ${-hem} ${hemY - 4}Q0 ${hemY + 34} ${hem} ${hemY - 4}C${hem * 0.96} ${hemY - 46} ${sh * 1.12} ${shY + b.torso * 0.5} ${sh * 1.06} ${shY + 28}Q${sh * 1.04} ${shY} ${sh * 0.5} ${shY - 4}Z`;
  const cloth = kind === "tide" ? k.lin([[0, "#7fe6ea"], [0.4, "#1b9ac0"], [1, "#0f4f96"]], 0.2) : kind === "aurum" ? k.lin([[0, "#ffe88a"], [0.35, "#ffb52e"], [0.7, "#e07a1c"], [1, "#b04a1e"]], 0.3) : k.vol(main);
  const ripple = (n: number, c: string, w: number, o: number) => Array.from({ length: n }, (_, i) => {
    const y = shY + 30 + (i * (b.torso - 40)) / (n - 1), q = i % 2 ? 1 : -1;
    return wire(d`M${-hem} ${y + 8 * q}C${-hem * 0.5} ${y - 22 * q} ${-hem * 0.2} ${y + 26 * q} ${hem * 0.1} ${y}S${hem * 0.7} ${y - 18 * q} ${hem} ${y + 12 * q}`, c, w, `opacity="${o}"`);
  }).join("");
  const seamX = 9, fy = (t: number) => shY + b.torso * t;
  let robe = k.path(bell, main, 5, cloth);
  if (kind === "tide") robe += k.clip(`<path d="${bell}"/>`, ripple(5, "#bff8ff", 5, 0.75) + ripple(3, "#ffffff", 2.5, 0.7) + k.glow(hem * 0.4, hemY - 24, 60, "#8ff4ff", 0.7));
  if (kind === "aurum") robe += k.clip(`<path d="${bell}"/>`, ripple(5, "#fff3b0", 6, 0.8) + ripple(4, "#c4551c", 4, 0.55) + k.glow(-hem * 0.3, fy(0.55), 66, "#fff0a0", 0.8));
  robe += k.tube(d`M${seamX - 5} ${fy(0.12)}Q${seamX + 2} ${fy(0.55)} ${seamX + 5} ${hemY + 10}`, trim, kind === "plum" ? 14 : 9, 3);
  if (kind === "plum") {
    robe += Array.from({ length: 11 }, (_, i) => { const u = (i / 10) * 2 - 1; return k.egg(u * hem, hemY + 15 * (1 - u * u) - 2, 15, 13, trim, 3.5); }).join("");
    robe += [0.28, 0.48, 0.68].map((t) => k.tube(d`M${seamX - 26} ${fy(t)}Q${seamX} ${fy(t) - 14} ${seamX + 26} ${fy(t)}Q${seamX} ${fy(t) + 12} ${seamX - 26} ${fy(t)}`, "#fff0d2", 4, 2.5) + k.egg(seamX, fy(t), 7.5, 14, "#f0a040", 3.5, 8)).join("");
    robe += k.path(d`M${hem * 0.42} ${fy(0.66)}L${hem * 0.78} ${fy(0.63)}L${hem * 0.8} ${fy(0.8)}Q${hem * 0.6} ${fy(0.88)} ${hem * 0.44} ${fy(0.82)}Z`, mix(main, "#ffb0f0", 0.2), 3.5);
  } else if (kind === "aurum") {
    robe += Array.from({ length: 9 }, (_, i) => { const u = (i / 8) * 2 - 1; return k.egg(u * hem * 0.97, hemY + 16 * (1 - u * u) + (i % 2 ? 7 : 0), 14, i % 2 ? 17 : 11, "#ffb52e", 3.5); }).join("");
  } else robe += k.tube(d`M${-hem * 0.98} ${hemY - 4}Q0 ${hemY + 34} ${hem * 0.98} ${hemY - 4}`, trim, 18);
  if (kind === "starter") {
    robe += k.path(d`M${-sh * 1.06} ${shY + 30}Q${-sh * 0.95} ${shY - 6} ${-sh * 0.4} ${shY - 6}L${sh * 0.4} ${shY - 6}Q${sh * 0.95} ${shY - 6} ${sh * 1.06} ${shY + 30}L${sh * 0.62} ${shY + 44}L${sh * 0.34} ${shY + 30}L${seamX} ${shY + 50}L${-sh * 0.3} ${shY + 30}L${-sh * 0.62} ${shY + 44}Z`, mix(main, "#ffe9c8", 0.14))
      + wire(d`M${-sh * 1.0} ${shY + 31}L${-sh * 0.62} ${shY + 42}L${-sh * 0.3} ${shY + 28}L${seamX} ${shY + 48}L${sh * 0.34} ${shY + 28}L${sh * 0.62} ${shY + 42}L${sh * 1.0} ${shY + 31}`, trim, 7);
    robe += k.path(d`M${hem * 0.44} ${hemY - 44}L${hem * 0.66} ${hemY - 48}L${hem * 0.7} ${hemY - 26}L${hem * 0.5} ${hemY - 20}Z`, guild?.[1] ?? mix(trim, "#c46a3a", 0.3), 3.5);
    if (!guild) robe += k.tube(d`M${-sh * 1.1} ${fy(0.54)}Q0 ${fy(0.54) + 22} ${sh * 1.12} ${fy(0.54)}`, "#8a4a2b", 11, 3.5) + d`<circle cx="-12" cy="${fy(0.54) + 11}" r="14" fill="none" stroke="${lineOf(GOLD)}" stroke-width="13"/><circle cx="-12" cy="${fy(0.54) + 11}" r="14" fill="none" stroke="${GOLD}" stroke-width="7"/>`;
  }
  if (kind === "aurum") robe += k.path(d`M${-sh * 0.7} ${shY + 8}L${-sh * 1.2} ${shY - 32}Q${-sh * 0.3} ${shY - 20} ${seamX} ${shY + 36}Q${sh * 0.3} ${shY - 20} ${sh * 1.2} ${shY - 32}L${sh * 0.7} ${shY + 8}L${seamX} ${shY + 52}Z`, "#ffcf4a") + k.egg(seamX, shY + 46, 17, 17, GOLD) + k.egg(seamX, shY + 46, 10, 10, "#f0304a", 3) + k.shine(seamX + 3, shY + 42, 3, 3, 0, 0.9);
  if (kind === "tide") robe += k.path(d`M${-sh} ${shY + 16}Q${-sh * 0.8} ${shY - 12} 0 ${shY - 8}Q${sh * 0.8} ${shY - 12} ${sh} ${shY + 16}Q${sh * 0.5} ${shY + 40} ${seamX} ${shY + 34}Q${-sh * 0.5} ${shY + 40} ${-sh} ${shY + 16}Z`, "#35b9cf") + [-0.9, -0.45, 0, 0.45, 0.9].map((a) => k.egg(seamX + Math.sin(a) * 15, shY + 40 - Math.cos(a) * 13, 5.5, 13, guild?.[1] ?? "#ff9d8c", 2.5, a * 57)).join("") + k.egg(seamX, shY + 42, 8, 8, "#fff4ea", 3);
  if (guild) {
    const sash = d`M${sh * 0.98} ${shY + 18}Q${sh * 0.1} ${shY + 60} ${-sh * 1.08} ${fy(0.7)}`;
    robe += k.tube(sash, guild[1], 25, 4) + wire(sash, guild[0], 5, 'stroke-dasharray="1 13" opacity=".95"') + move(-sh * 0.42, shY + 74, badgeArt(k, outfit.guild as string, guild as [string, string]), 1.02);
  }

  /* Boots */
  const feet = [-1, 1].map((e) => k.path(d`M${e * hem * 0.36 - 21} ${hemY}L${e * hem * 0.36 + 21} ${hemY}L${e * hem * 0.36 + 23} -20Q${e * hem * 0.36 + 34 + e * 5} -2 ${e * hem * 0.36 + 18} 0L${e * hem * 0.36 - 22} 0Q${e * hem * 0.36 - 36 + e * 5} -4 ${e * hem * 0.36 - 23} -20Z`, boot) + (b.leg > 24 ? k.tube(d`M${e * hem * 0.36 - 19} ${-b.leg - 2}L${e * hem * 0.36 + 19} ${-b.leg - 2}`, mix(boot, "#ffe2b0", 0.55), 11, 3.5) : "")).join("");

  /* Arms: shoulder to cuff to hand. */
  const arm = (e: number, cx: number, cy: number, hx: number, hy: number) => {
    const sx = e * sh * 0.82, sy = shY + 26, n = Math.hypot(cx - sx, cy - sy), nx = (cy - sy) / n, ny = -(cx - sx) / n, bow = 12 * e;
    const p = (x: number, y: number, w: number) => [x + nx * w, y + ny * w, x - nx * w, y - ny * w];
    const [ax, ay, bx, by] = p(sx, sy, 20), [c1, c2, c3, c4] = p(cx, cy, 27);
    return { sleeve: k.path(d`M${ax} ${ay}Q${(ax + c1) / 2 + bow} ${(ay + c2) / 2 + 4} ${c1} ${c2}L${c3} ${c4}Q${(bx + c3) / 2 + bow} ${(by + c4) / 2 + 4} ${bx} ${by}Q${sx - e * 16} ${sy - 4} ${ax} ${ay}Z`, main, 4.5, kind === "tide" || kind === "aurum" ? cloth : undefined) + k.tube(d`M${c1} ${c2}L${c3} ${c4}`, trim, kind === "plum" ? 19 : 14),
      hand: k.egg(hx, hy, 21, 19, skin), thumb: k.egg(hx - e * 13, hy - 9, 8, 11, skin, 3.5, -e * 30) };
  };
  const side = Math.max(hem, rx + 6), wx = -side - 34, wy = shY + 58, flip = outfit.wand === "wand-tidebell" || outfit.wand === "wand-bramble";
  const right = outfit.wand ? arm(-1, wx + 30, shY + 60, wx, wy) : arm(-1, -hem - 6, shY + 20, -hem - 32, shY - 6);
  const perch = outfit.pet === "pet-owl", px = Math.max(hem + 40, rx + 62);
  const left = perch ? arm(1, px - 28, shY + 62, px, shY + 60) : arm(1, hem - 2, hemY - 40, hem + 13, hemY - 16);
  const arms = right.sleeve + (outfit.wand ? right.thumb + move(wx, wy, flip ? `<g transform="scale(-1 1)">${wandArt(k, outfit.wand)}</g>` : wandArt(k, outfit.wand), 1.06, flip ? -4 : -14) + right.hand + wire(d`M${wx - 6} ${wy - 6}q12 -4 17 2M${wx - 6} ${wy + 4}q12 -3 16 2`, lineOf(skin), 2.5, 'opacity=".5"')
    : right.hand + [-34, -8, 18].map((a) => move(-hem - 34, shY - 10, k.egg(0, -20, 7.5, 13, skin, 3.5), 1, a)).join("") + k.egg(-hem - 33, shY - 5, 17, 15, skin, 0))
    + left.sleeve + (perch ? left.hand + move(px + 3, shY + 50, petArt(k, "pet-owl"), 0.92) : left.thumb + left.hand);

  /* Scarf */
  let scarf = "";
  if (outfit.scarf) {
    const aurora = outfit.scarf === "scarf-aurora", loop = d`M${-sh * 0.92} ${shY + 2}Q0 ${shY + 40} ${sh * 0.92} ${shY + 2}`, tx = sh * 0.52, tail = d`M${tx} ${shY + 22}C${tx + 16} ${shY + 56} ${tx - 10} ${shY + 84} ${tx + 10} ${shY + 122}`;
    const base = aurora ? k.along([[0, "#59f2a0"], [0.25, "#4fd8f0"], [0.5, "#8f7bff"], [0.75, "#ff7bd8"], [1, "#7dffc0"]], -70, shY, 70, shY + 120) : "#fff3dc";
    const band = (p: string, w: number) => k.tube(p, aurora ? "#7fb8ff" : "#ffd9d9", w, 4.5, base) + (aurora ? wire(p, "#ffffff", w - 6, 'stroke-dasharray="1 24" opacity=".3"')
      : `<path d="${p}" fill="none" stroke="#ff4f80" stroke-width="${w}" stroke-dasharray="15 33" stroke-dashoffset="-6"/><path d="${p}" fill="none" stroke="#4fd0a4" stroke-width="${w}" stroke-dasharray="11 37" stroke-dashoffset="-30"/>`);
    scarf = [-12, -4, 4, 12].map((x, i) => k.tube(d`M${tx + 10 + x} ${shY + 126}l${x * 0.2} 14`, aurora ? ["#4fd8f0", "#8f7bff", "#ff7bd8", "#7dffc0"][i] : i % 2 ? "#fff3dc" : "#ff4f80", 5, 3)).join("") + band(tail, 31) + band(loop, 34)
      + (aurora ? k.path(star(tx + 2, shY + 154, 9), "#ffe0ff", 3) + twinkle(tx + 26, shY + 100, 11) : "");
  }

  /* Head, in its own space with the centre at the origin. */
  const hatted = !!outfit.hat, crown = outfit.hat === "hat-comet", dark = lineOf(hair);
  const ball = (x: number, y: number, r: number) => k.egg(x * rx, y * ry, r, r * 0.94, hair, 4) + wire(d`M${x * rx - r * 0.45} ${y * ry}q${r * 0.4} ${-r * 0.7} ${r * 0.8} ${-r * 0.1}`, dark, 2.5, 'opacity=".55"');
  let back = "", front = "";
  const cap = (n: number, drop: number, dip: number, top = 1.2) => {
    const arc = (x: number) => -ry * (0.62 - 0.52 * x * x) + drop;
    let p = d`M${-rx * 1.03} ${ry * 0.12}C${-rx * 1.14} ${-ry * 0.7} ${-rx * 0.7} ${-ry * top} 0 ${-ry * top}C${rx * 0.7} ${-ry * top} ${rx * 1.14} ${-ry * 0.7} ${rx * 1.03} ${ry * 0.12}`;
    for (let i = 0; i < n; i++) {
      const x0 = 1 - (2 * i) / n, x1 = 1 - (2 * (i + 1)) / n, xm = (x0 + x1) / 2;
      p += d`Q${xm * rx * 0.98} ${arc(xm) + dip} ${x1 * rx * (i === n - 1 ? 1.03 : 0.95)} ${i === n - 1 ? ry * 0.12 : arc(x1)}`;
    }
    return k.path(`${p}Z`, hair, 4.5) + Array.from({ length: n - 1 }, (_, i) => { const x = 1 - (2 * (i + 1)) / n; return wire(d`M${x * rx * 0.93} ${arc(x) - 5}Q${x * rx * 0.8} ${-ry * 0.85} ${x * rx * 0.45} ${-ry * (top - 0.12)}`, dark, 2.8, 'opacity=".45"'); }).join("") + k.shine(rx * 0.34, -ry * (top - 0.24), rx * 0.24, 7, 14, 0.3);
  };
  if (style === "none") front = hatted ? "" : k.tube(d`M2 ${-ry}C-2 ${-ry - 22} 10 ${-ry - 40} 22 ${-ry - 32}C32 ${-ry - 24} 20 ${-ry - 14} 14 ${-ry - 22}`, mix(hair, "#8a4a2b", 0.3), 7, 3.5);
  if (style === "bob") {
    back = k.path(d`M0 ${-ry * 1.2}C${-rx * 1.1} ${-ry * 1.2} ${-rx * 1.34} ${-ry * 0.3} ${-rx * 1.34} ${ry * 0.7}Q${-rx * 1.2} ${ry * 1.12} ${-rx * 0.62} ${ry * 0.98}L${rx * 0.62} ${ry * 0.98}Q${rx * 1.24} ${ry * 1.1} ${rx * 1.34} ${ry * 0.62}C${rx * 1.32} ${-ry * 0.4} ${rx * 1.1} ${-ry * 1.2} 0 ${-ry * 1.2}Z`, hair, 5) + wire(d`M${-rx * 1.16} ${ry * 0.1}Q${-rx * 1.2} ${ry * 0.5} ${-rx * 1.08} ${ry * 0.86}M${rx * 1.16} ${ry * 0.1}Q${rx * 1.2} ${ry * 0.5} ${rx * 1.08} ${ry * 0.86}`, dark, 3, 'opacity=".5"');
    front = cap(5, 0, 24);
  }
  if (style === "curls") {
    const side: [number, number, number][] = [[-1.08, 0.52, 19], [1.1, 0.5, 20], [-1.18, 0.16, 22], [1.18, 0.12, 22], [-1.12, -0.26, 24], [1.12, -0.3, 25]];
    const top: [number, number, number][] = [[-0.92, -0.66, 25], [0.94, -0.7, 26], [-0.56, -1.0, 27], [0.6, -1.04, 28], [0, -1.16, 30], [-0.66, -0.62, 19], [-0.3, -0.76, 21], [0.08, -0.8, 21], [0.44, -0.74, 21], [0.74, -0.56, 18]];
    back = side.map(([x, y, r]) => ball(x, y, r)).join("");
    front = (hatted ? top.slice(5) : top).map(([x, y, r]) => ball(x, y, r)).join("");
  }
  if (style === "spikes") {
    const spike = (a: number, l: number, w: number) => { const s = Math.sin(a), c = -Math.cos(a); return k.path(d`M${(s * 0.8 - c * w) * rx} ${(c * 0.8 + s * w) * ry}Q${s * rx * 1.12 - c * 20} ${c * ry * 1.12 + s * 14} ${s * rx * l + 8} ${c * ry * l}Q${s * rx * 1.1 + c * 14} ${c * ry * 1.1 - s * 14} ${(s * 0.8 + c * w) * rx} ${(c * 0.8 - s * w) * ry}Z`, hair, 4.5); };
    back = [-2.0, 2.0, -1.65, 1.6, -1.25, 1.2].map((a, i) => spike(a, 1.42 + (i % 3) * 0.08, 0.24)).join("") + (hatted && !crown ? "" : [-0.86, 0.82, -0.46, 0.44, 0].map((a, i) => spike(a, 1.62 + (i % 2) * 0.16, 0.26)).join(""));
    front = cap(7, -8, hatted ? 10 : -26, hatted ? 1.1 : 1.14);
  }
  if (style === "bun") {
    if (!hatted) back = k.tube(d`M-34 ${-ry * 1.26}L46 ${-ry * 1.7}`, "#a8653c", 6, 3) + k.egg(50, -ry * 1.72, 9, 9, "#4dffb0", 3.5) + k.egg(4, -ry * 1.46, 38, 32, hair, 4.5) + wire(d`M-24 ${-ry * 1.5}Q4 ${-ry * 1.78} 34 ${-ry * 1.52}M-22 ${-ry * 1.36}Q4 ${-ry * 1.6} 36 ${-ry * 1.38}`, dark, 3, 'opacity=".5"') + k.tube(d`M-22 ${-ry * 1.17}Q2 ${-ry * 1.1} 26 ${-ry * 1.18}`, GOLD, 9, 3);
    back += [-1, 1].map((e) => k.path(d`M${e * rx * 0.9} ${-ry * 0.3}Q${e * rx * 1.26} ${ry * 0.3} ${e * rx * 1.12} ${ry * 0.94}Q${e * rx * 0.96} ${ry * 0.5} ${e * rx * 0.8} ${ry * 0.1}Z`, hair, 4)).join("");
    front = cap(6, 2, 24);
  }
  if (style === "long") {
    back = [-1, 1].map((e) => k.path(d`M0 ${-ry * 1.2}C${e * rx * 1.1} ${-ry * 1.2} ${e * rx * 1.36} ${-ry * 0.2} ${e * rx * 1.28} ${ry * 0.8}C${e * rx * 1.24} ${ry * 1.4} ${e * rx * 1.42} ${ry * 1.8} ${e * rx * 1.18} ${ry * 2.3}C${e * rx * 1.0} ${ry * 2.1} ${e * rx * 0.7} ${ry * 2.0} ${e * rx * 0.66} ${ry * 1.5}L0 ${ry * 0.4}Z`, hair, 5) + wire(d`M${e * rx * 1.08} ${ry * 0.2}Q${e * rx * 1.02} ${ry * 1.2} ${e * rx * 1.12} ${ry * 1.96}`, dark, 3, 'opacity=".5"')).join("");
    front = k.path(d`M${-rx * 1.04} ${ry * 0.3}C${-rx * 1.18} ${-ry * 0.7} ${-rx * 0.7} ${-ry * 1.2} 0 ${-ry * 1.2}C${rx * 0.7} ${-ry * 1.2} ${rx * 1.18} ${-ry * 0.7} ${rx * 1.04} ${ry * 0.3}C${rx * 0.98} ${-ry * 0.3} ${rx * 0.5} ${-ry * 0.6} ${rx * 0.12} ${-ry * 0.86}C${-rx * 0.3} ${-ry * 0.5} ${-rx * 0.92} ${-ry * 0.4} ${-rx * 1.04} ${ry * 0.3}Z`, hair, 4.5) + wire(d`M${rx * 0.12} ${-ry * 0.9}L${rx * 0.06} ${-ry * 1.14}M${rx * 0.4} ${-ry * 0.74}Q${rx * 0.4} ${-ry} ${rx * 0.2} ${-ry * 1.12}M${-rx * 0.4} ${-ry * 0.62}Q${-rx * 0.36} ${-ry} ${-rx * 0.1} ${-ry * 1.12}`, dark, 3, 'opacity=".45"');
  }
  if (style === "swoop") {
    back = [-1, 1].map((e) => k.path(d`M${e * rx * 0.7} ${-ry * 0.8}Q${e * rx * 1.26} ${-ry * 0.3} ${e * rx * 1.1} ${ry * 0.6}Q${e * rx * 0.96} ${ry * 0.2} ${e * rx * 0.8} ${ry * 0.1}Z`, hair, 4.5)).join("");
    front = cap(4, -4, 8, 1.12) + (hatted ? "" : k.path(d`M${-rx * 1.06} ${-ry * 0.42}C${-rx * 1.3} ${-ry * 1.3} ${-rx * 0.4} ${-ry * 1.76} ${rx * 0.4} ${-ry * 1.56}C${rx * 0.96} ${-ry * 1.42} ${rx * 1.12} ${-ry * 1.0} ${rx * 1.62} ${-ry * 1.2}C${rx * 1.5} ${-ry * 0.72} ${rx * 1.0} ${-ry * 0.62} ${rx * 0.5} ${-ry * 0.8}C${-rx * 0.1} ${-ry * 1.0} ${-rx * 0.7} ${-ry * 0.9} ${-rx * 1.06} ${-ry * 0.42}Z`, hair, 5) + wire(d`M${-rx * 0.86} ${-ry * 0.8}C${-rx * 0.6} ${-ry * 1.5} ${rx * 0.3} ${-ry * 1.46} ${rx * 0.9} ${-ry * 1.0}M${-rx * 0.6} ${-ry * 0.92}C${-rx * 0.2} ${-ry * 1.26} ${rx * 0.4} ${-ry * 1.2} ${rx * 0.8} ${-ry * 0.86}`, dark, 3, 'opacity=".45"') + k.shine(-rx * 0.1, -ry * 1.46, rx * 0.3, 6, -4, 0.35));
  }
  const skull = d`M0 ${-ry}C${rx * 0.66} ${-ry} ${rx} ${-ry * 0.56} ${rx} ${ry * 0.12}C${rx} ${ry * 0.74} ${rx * 0.6} ${ry} 0 ${ry}C${-rx * 0.6} ${ry} ${-rx} ${ry * 0.74} ${-rx} ${ry * 0.12}C${-rx} ${-ry * 0.56} ${-rx * 0.66} ${-ry} 0 ${-ry}Z`;
  const flush = mix(skin, "#ff4f62", 0.55);
  const head = [-1, 1].map((e) => k.egg(e * rx * 0.99, ry * 0.12, 13, 17, skin) + k.egg(e * rx * 1.0, ry * 0.14, 6, 9, flush, 0)).join("") + k.path(skull, skin, 5, k.face(skin))
    + [-1, 1].map((e) => k.glow(e * rx * 0.64, ry * 0.42, 34, flush, 0.75)).join("") + (face === "bearded" ? beard(k, rx, ry, hair) : "") + faceArt(k, face, rx, ry, skin, hair);
  const brow = -ry * (crown ? 0.66 : 0.6);

  const pet = outfit.pet && !perch ? (outfit.pet === "pet-moonmoth" ? move(side + 92, headY + (outfit.hat === "hat-lantern" ? 6 : -34), petArt(k, outfit.pet), 0.94, 8) : move(hem + 62, 10, petArt(k, outfit.pet), 1.02)) : "";
  const shade = d`<ellipse cx="6" cy="0" rx="${hem * 1.12}" ry="15" fill="#1a0a44" opacity=".5"/>` + (pet && outfit.pet !== "pet-moonmoth" ? d`<ellipse cx="${hem + 66}" cy="8" rx="64" ry="12" fill="#1a0a44" opacity=".45"/>` : "");
  return `<g transform="scale(${b.size})">${shade}${move(0, headY, back)}${feet}${robe}${scarf}${move(0, headY, head + front + (outfit.hat ? move(0, brow, hatArt(k, outfit.hat, rx * 0.94), 1, outfit.hat === "hat-crumple" ? -4 : 2) : ""))}${arms}${pet}</g>`;
}

function beard(k: Ink, rx: number, ry: number, hair: string): string {
  const lock = (x: number, len: number, w: number, lean: number) => k.path(d`M${(x - w) * rx} ${ry * 0.44}C${(x - w * 1.5) * rx} ${ry * 0.9} ${(x + lean - w * 0.4) * rx} ${ry * len * 0.86} ${(x + lean) * rx} ${ry * len}C${(x + lean + w * 1.2) * rx} ${ry * len * 0.8} ${(x + w * 1.6) * rx} ${ry * 0.9} ${(x + w) * rx} ${ry * 0.44}Z`, hair, 4);
  return k.path(d`M${-rx * 1.0} ${ry * 0.1}Q${-rx * 0.86} ${ry * 0.5} ${-rx * 0.4} ${ry * 0.5}L${rx * 0.4} ${ry * 0.5}Q${rx * 0.86} ${ry * 0.5} ${rx * 1.0} ${ry * 0.1}Q${rx * 1.04} ${ry * 1.1} 0 ${ry * 1.16}Q${-rx * 1.04} ${ry * 1.1} ${-rx * 1.0} ${ry * 0.1}Z`, hair, 4.5)
    + [[-0.68, 1.22, 0.17, 0.04], [0.68, 1.24, 0.17, -0.04], [-0.36, 1.5, 0.19, 0.04], [0.38, 1.46, 0.19, -0.02], [0, 1.82, 0.22, 0.05]].map(([x, l, w, n]) => lock(x, l, w, n)).join("");
}

const IRIS: Record<(typeof FACES)[number], string> = { beaming: "#1fb3a6", sly: "#ff9a1f", dreamy: "#8f5cf0", gobsmacked: "#3f78f0", bearded: "#4a7cf5", spectacled: "#a4532c" };
function faceArt(k: Ink, face: (typeof FACES)[number], rx: number, ry: number, skin: string, hair: string): string {
  const ex = rx * 0.41, big = face === "gobsmacked" ? 1.16 : 1, W = 22 * big, H = 26 * big, ink = "#2a1038", lid = mix(skin, "#7a2f5a", 0.2), brow = mix(hair, "#2a1746", 0.35);
  const half = face === "dreamy" ? -0.18 : face === "sly" ? -0.12 : -2;
  const eyes = [-1, 1].map((e) => {
    const x = e * ex, y = -ry * 0.04, look = face === "sly" ? 4 : e * -2 + 1, white = d`<ellipse cx="${x}" cy="${y}" rx="${W}" ry="${H}"/>`;
    const lash = face === "dreamy" || face === "gobsmacked" ? wire(d`M${x + e * W * 0.86} ${y - H * 0.5}l${e * 13} -8M${x + e * W * 0.98} ${y - H * 0.2}l${e * 13} -2`, ink, 4) : "";
    return lash + d`<ellipse cx="${x}" cy="${y}" rx="${W}" ry="${H}" fill="${k.lin([[0, "#d9ccf2"], [0.35, "#fffaf4"]])}" stroke="${mix(skin, "#210b45", 0.72)}" stroke-width="4.5"/>` + k.clip(white, d`<circle cx="${x + look}" cy="${y + 2}" r="${W * 0.72}" fill="${k.lin([[0, mix(IRIS[face], "#150822", 0.45)], [1, mix(IRIS[face], "#ffffff", 0.25)]])}"/><circle cx="${x + look}" cy="${y + 2}" r="${W * 0.43}" fill="#150822"/><ellipse cx="${x + look - W * 0.28}" cy="${y - H * 0.26}" rx="${W * 0.24}" ry="${W * 0.28}" fill="#fff"/><circle cx="${x + look + W * 0.28}" cy="${y + H * 0.32}" r="${W * 0.11}" fill="#fff"/>`
      + (half > -1 ? d`<rect x="${x - W - 2}" y="${y - H - 4}" width="${W * 2 + 4}" height="${H * (1 + half) + 4}" fill="${lid}"/>` : ""))
      + (half > -1 ? wire(d`M${x - W * 0.99} ${y + H * half}Q${x} ${y + H * half - (face === "dreamy" ? -3 : 2)} ${x + W * 0.99} ${y + H * half}`, ink, 5) : wire(d`M${x - W * 0.94} ${y - H * 0.42}Q${x} ${y - H * 1.36} ${x + W * 0.94} ${y - H * 0.42}`, ink, 5.5));
  }).join("");
  const by = -ry * 0.04 - H - 9;
  const brows = face === "sly" ? [[-1, 5], [1, -8]] : face === "gobsmacked" ? [[-1, -7], [1, -7]] : [[-1, 0], [1, -2]];
  const browArt = brows.map(([e, up]) => k.tube(d`M${e * (ex - 17)} ${by + up + (face === "sly" && e < 0 ? 6 : 2)}Q${e * ex} ${by + up - 8} ${e * (ex + 17)} ${by + up + 3}`, brow, face === "bearded" || face === "beaming" ? 11 : 7, 2.5)).join("");
  const nose = k.egg(1, ry * 0.32, face === "bearded" ? 16 : 10.5, face === "bearded" ? 14 : 9.5, mix(skin, "#ff5a62", 0.5), 3) + k.shine(4, ry * 0.32 - 4, 3.5, 2.5, 0, 0.6);
  const my = ry * 0.56;
  const open = (w: number, h: number) => { const p = d`M${-w} ${my}Q0 ${my + 9} ${w} ${my - 3}Q${w * 0.8} ${my + h} 0 ${my + h}Q${-w * 0.8} ${my + h} ${-w} ${my}Z`; return k.path(p, "#5a1030", 4, "#5a1030", ink) + k.clip(`<path d="${p}"/>`, d`<ellipse cx="2" cy="${my + h}" rx="${w * 0.6}" ry="${h * 0.45}" fill="#ff6f86"/><path d="M${-w} ${my - 6}L${w} ${my - 8}L${w * 0.86} ${my + 9}Q0 ${my + 16} ${-w * 0.86} ${my + 11}Z" fill="#fff8e6"/>`); };
  const mouth = face === "beaming" ? open(rx * 0.36, ry * 0.36)
    : face === "gobsmacked" ? k.egg(1, my + 13, 13, 18, "#5a1030", 4) + d`<ellipse cx="1" cy="${my + 22}" rx="8" ry="7" fill="#ff6f86"/>`
    : face === "bearded" ? open(17, 15) + k.path(d`M0 ${ry * 0.46}C${-rx * 0.2} ${ry * 0.4} ${-rx * 0.5} ${ry * 0.5} ${-rx * 0.66} ${ry * 0.36}C${-rx * 0.62} ${ry * 0.74} ${-rx * 0.2} ${ry * 0.74} 0 ${ry * 0.6}C${rx * 0.2} ${ry * 0.74} ${rx * 0.62} ${ry * 0.74} ${rx * 0.66} ${ry * 0.34}C${rx * 0.5} ${ry * 0.5} ${rx * 0.2} ${ry * 0.4} 0 ${ry * 0.46}Z`, mix(hair, "#fff0d2", 0.22), 4)
    : face === "sly" ? wire(d`M-20 ${my + 8}Q8 ${my + 18} 28 ${my - 5}`, ink, 5) + k.path(d`M14 ${my + 8}l9 -4l-1 13Z`, "#fff8e6", 2.5)
    : face === "spectacled" ? wire(d`M-20 ${my + 2}Q0 ${my + 18} 21 ${my}`, ink, 5) + k.path(d`M-9 ${my + 10}h9v12q-8 2 -9 -2ZM0 ${my + 10}h9v10q-1 4 -9 2Z`, "#fff8e6", 2.5)
    : wire(d`M-14 ${my + 3}Q0 ${my + 16} 15 ${my + 3}`, ink, 5);
  const freckles = face === "sly" || face === "dreamy" ? [-1, 1].flatMap((e) => [[0.62, 0.34], [0.74, 0.4], [0.66, 0.48]].map(([x, y]) => d`<circle cx="${e * x * rx}" cy="${y * ry}" r="2.6" fill="${mix(skin, "#a03a4a", 0.6)}"/>`)).join("") : "";
  const ring = (x: number) => d`<circle cx="${x}" cy="${-ry * 0.02}" r="32" fill="#bfeaff" fill-opacity=".14" stroke="${ink}" stroke-width="12"/><circle cx="${x}" cy="${-ry * 0.02}" r="32" fill="none" stroke="#f5b038" stroke-width="6.5"/><path d="M${x - 20} ${-ry * 0.02 - 12}q6 -12 16 -13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>`;
  const glasses = face === "spectacled" ? k.tube(d`M${-rx * 0.96} -8L${-ex - 32} -4M${rx * 0.96} -8L${ex + 32} -4M${-(ex - 31)} -6Q0 -14 ${ex - 31} -6`, "#f5b038", 6, 3) + ring(-ex) + ring(ex) : "";
  return eyes + (face === "spectacled" ? "" : browArt) + freckles + mouth + nose + glasses;
}

/** How far the drawing reaches from the feet, for fitting it into a picture. */
export function wizardBox(look: Look, outfit: Outfit): { left: number; right: number; up: number } {
  const b = SHAPES[BODIES[look.body]], side = Math.max(b.hem, b.rx + 6), style = HAIRS[look.hair];
  const top = outfit.hat ? (outfit.hat === "hat-comet" ? 78 : outfit.hat === "hat-lantern" ? 122 : 100) : style === "bun" ? 72 : style === "spikes" ? 68 : style === "swoop" ? 48 : 34;
  const right = outfit.pet === "pet-moonmoth" ? side + 180 : outfit.pet === "pet-owl" ? Math.max(b.hem, b.rx + 22) + 108 : outfit.pet ? b.hem + 130 : b.hem + 40;
  return {
    left: b.size * (outfit.wand ? side + (outfit.wand === "wand-tidebell" ? 130 : 106) : b.hem + 62), right: b.size * right,
    up: b.size * Math.max(b.leg + 16 + b.torso + 2 * b.ry - 20 + top, outfit.wand ? b.leg + b.torso + 160 : 0),
  };
}
