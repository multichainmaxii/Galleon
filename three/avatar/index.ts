/** A wizard: one skeleton, a few baked surfaces, and everything it can wear. */
import { Bone, Group, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Skeleton, SkinnedMesh, Sphere, Vector3, type Material } from "three";
import { BODIES, encodeLook, hash, type Look, type Outfit } from "@/lib/look";
import type { AvatarActor, Prop, Quality } from "../contracts";
import { makePet, makeWand } from "../props";
import { BODYWORK, cloth, cometMaterial, glowMaterial, tick } from "./cloth";
import { STUFF, type Folk } from "./dye";
import { buildBody } from "./body";
import { buildHat, buildScarf, cometShape, HAT_BENDS, HAT_TOP, hatScale, LAMP_DROP, type HatId } from "./extras";
import { buildHead, HEAD, headJoints, headShape, lidTravel } from "./head";
import { buildHair } from "./hair";
import { act, ask, bendLeg, chance, GRIPS, J, MOVE_TIME, newPose, pull, reach, spring, step, under, weight, type Grip, type Move, type Spring, type Step } from "./motion";
import { armTop, B, BODY, DIGITS, HAT, NAMES, PARENT, SKIRT, hatRadius, headY, restPose, restWorld, torsoAt, type Body, type BoneName, type Joint } from "./rig";
import { buildRobe, robeId } from "./robes";
import { buildGoggles } from "./trade";
import { Batch, blob, bump, clamp, grid, lerp, mat, segs, smooth, type Kit, type P3 } from "./sculpt";

const isHat = (id?: string): id is HatId => id === "hat-crumple" || id === "hat-lantern" || id === "hat-comet";
const isScarf = (id?: string): id is "scarf-candy" | "scarf-aurora" => id === "scarf-candy" || id === "scarf-aurora";
/** What to leave out when a garment is shown on a stand. */
type Stand = "robe" | "hat" | "scarf" | null;

/** Where the skull turns on the neck, from the middle of the head. */
const NOD = new Vector3(0, -0.055, -0.018), ACROSS = new Vector3(0, 0, 1), OUT = new Vector3(1, 0, 0), UPRIGHT = new Vector3(0, 1, 0), CARRYING = ["root", "hips", "spine", "chest", "clavL", "armL", "foreL", "handL"] as const, CORNERS = ["cornerL", "cornerR"] as const;

/** Empty surfaces on a skeleton at rest, ready for somebody to be modelled. The picture scripts use this and plan() too. */
export function table(world: readonly Matrix4[], q: Quality): Kit {
  const batch = () => new Batch(world); HEAD.at.copy(world[B.head]);
  return { matte: batch(), cloth: batch(), weave: batch(), s: segs(q), unchest: world[B.chest].clone().invert() };
}

/** Who stands where: the build, the rest pose, and what goes on top. */
export function plan(look: Look, o: Outfit) {
  const b = BODY[BODIES[look.body]], shape = headShape(look), hat = isHat(o.hat) ? o.hat : null, scarf = isScarf(o.scarf) ? o.scarf : null, k = hatScale(b);
  const rest = restPose(b, headJoints(shape), hat ? (HAT_BENDS[hat].map(([x, y, z]) => [x * k, y * k, z * k]) as [P3, P3, P3]) : undefined);
  return { b, k, shape, hat, scarf, rest, world: restWorld(rest) };
}

class Wizard {
  readonly object = new Group();
  private readonly inner = new Group();
  private readonly bones: Bone[];
  private readonly at: Record<BoneName, Bone>;
  private readonly skeleton: Skeleton;
  private rest!: Record<BoneName, Joint>;
  private body!: Body;
  private meshes: SkinnedMesh[] = [];
  private lampGlow: Mesh<PlaneGeometry, ShaderMaterial> | null = null;
  private comet: Group | null = null;
  private spare: { dispose(): void }[] = [];
  private key = "";
  private seed = 0; /** Which of four ways this person stands about. */ private habit = 0; private tilt = 0; /** The street's clock has stopped for somebody who asked for no motion. */ private hushed = false; private lastT = NaN;
  private lids = { shut: 0.6, low: -0.16 };
  private outAngle = 0.2;
  /** Where the eyes have gone, how long they stay, and the blinks in between. */
  private readonly eyes = { x: 0, y: 0, nowX: 0, nowY: 0, left: 1, blink: 1.5, n: 0 };
  /** Resting turn of every bone, and how far each hand has closed from one grip to another. */
  private readonly still = NAMES.map(() => new Quaternion());
  private readonly held = [-1, -1]; 
  private readonly foot: Step = { z: 0, y: 0, pitch: 0 }; private readonly spot = new Vector3(); private readonly soles = [new Vector3(), new Vector3()]; private readonly pitch = [0, 0];
  private top = 1; private show = 1;
  private wandId?: string; private petId?: string;
  private wand: Prop | null = null; private pet: Prop | null = null;
  private readonly grip = new Group(); private readonly perch = new Group();
  private readonly tip = new Vector3();
  private readonly pose = newPose();
  private readonly sway: Record<"sx" | "sx2" | "sz" | "sz2" | "flare" | "flare2" | "twist" | "twist2" | "hx" | "hz" | "tx" | "tz" | "lx" | "lz" | "look" | "nod" | "roll" | "pet", Spring> = { sx: spring(), sx2: spring(), sz: spring(), sz2: spring(), flare: spring(), flare2: spring(), twist: spring(), twist2: spring(), hx: spring(), hz: spring(), tx: spring(), tz: spring(), lx: spring(), lz: spring(), look: spring(), nod: spring(), roll: spring(), pet: spring() };
  private readonly tails: { x: Spring; z: Spring }[][] = [0, 1].map(() => Array.from({ length: 5 }, () => ({ x: spring(), z: spring() })));
  /** The lower half of each skirt panel, and the cloth of each sleeve, which come after everything else. */
  private readonly hems = SKIRT.map(() => spring()); private readonly cuffs = [0, 1].map(() => ({ x: spring(), z: spring() })); private readonly legs = [{ thigh: 0, shin: 0 }, { thigh: 0, shin: 0 }];
  private readonly q1 = new Quaternion(); private readonly q2 = new Quaternion();
  /** How far the hands have closed on each other. */ private clasped = 0; private want = 0; private v = 0; private phase = 0; private rested = 0; private yaw = NaN; private lastUp = NaN; private lastSpin = 0; private said = 0;
  private move: Move | null = null; private since = 0;

  constructor(look: Look, outfit: Outfit, private readonly q: Quality, private readonly stand: Stand = null) {
    this.bones = NAMES.map((n) => { const b = new Bone(); b.name = n; return b; });
    this.at = Object.fromEntries(NAMES.map((n, i) => [n, this.bones[i]])) as Record<BoneName, Bone>;
    for (const n of NAMES) { const up = PARENT[n]; (up ? this.at[up] : this.inner).add(this.at[n]); }
    this.skeleton = new Skeleton(this.bones, NAMES.map(() => new Matrix4()));
    this.object.add(this.inner);
    this.at.handR.add(this.grip); this.at.handL.add(this.perch);
    this.set(look, outfit);
    for (let i = 0; i < 40; i++) this.update(0.033, i * 0.033);
  }

  set(look: Look, outfit: Outfit): void {
    const key = `${encodeLook(look)}|${outfit.robe}|${outfit.hat}|${outfit.scarf}|${outfit.guild}`;
    if (key !== this.key) { this.rebuild(look, outfit); this.key = key; }
    if (outfit.wand !== this.wandId) {
      if (this.wand) { this.grip.remove(this.wand.object); this.wand.dispose(); }
      this.wandId = outfit.wand; this.wand = outfit.wand ? makeWand(outfit.wand, this.q) : null;
      if (this.wand) {
        this.grip.add(this.wand.object);
        const given: unknown = this.wand.object.userData.tip;
        if (given instanceof Vector3) this.tip.copy(given);
        else this.tip.set(0, 0.6, 0);
      }
    }
    if (outfit.pet !== this.petId) {
      if (this.pet) { this.pet.object.removeFromParent(); this.pet.dispose(); }
      this.petId = outfit.pet; this.pet = outfit.pet ? makePet(outfit.pet, this.q) : null;
      if (this.pet) (this.pet.seat === "shoulder" ? this.perch : this.object).add(this.pet.object);
    }
    this.placeProps();
  }

  private placeProps() {
    const h = this.body.hand;
    this.grip.position.set(0.0255 * h, -0.083 * h, 0.002); this.perch.position.set(-0.016 * h, -0.07 * h, 0.046 * h * this.body.palm);
    this.held[0] = this.held[1] = -1;
  }

  private rebuild(look: Look & Folk, o: Outfit) {
    this.clear();
    const { b, k: k0, shape, hat, scarf, rest, world } = plan(look, o), kit = table(world, this.q); this.body = b; this.rest = rest;
    const person = this.stand === null;
    if (person || this.stand === "robe") buildRobe(kit, b, look, o);
    if (person) { buildBody(kit, b, look, o, this.q); buildHead(kit, b, look); buildHair(kit, b, look, hat !== null); if (look.trade === "keeper") buildGoggles(kit, shape); }
    if (hat && (person || this.stand === "hat")) buildHat(kit, b, hat, world[B.hat]);
    if (scarf && (person || this.stand === "scarf")) buildScarf(kit, b, scarf);
    if (this.stand) this.furniture(kit, b);

    NAMES.forEach((n, i) => {
      const j = this.rest[n], bone = this.at[n];
      bone.position.set(...j.p); bone.rotation.set(...(j.r ?? [0, 0, 0])); bone.scale.set(...(j.s ?? [1, 1, 1]));
      this.skeleton.boneInverses[i].copy(world[i]).invert(); this.still[i].copy(bone.quaternion);
    });
    const robe = robeId(o);
    const surfaces: [Batch, () => Material][] = [[kit.matte, BODYWORK], [kit.cloth, () => cloth(robe === "aurum" ? "aurum" : "tide")], [kit.weave, () => cloth("aurora")]];
    for (const [part, material] of surfaces) {
      const geo = part.build();
      if (!geo) continue;
      const mesh = new SkinnedMesh(geo, material());
      mesh.castShadow = true; mesh.receiveShadow = this.q > 0; mesh.renderOrder = -3;
      mesh.boundingSphere = geo.boundingSphere = new Sphere(new Vector3(0, 0.95, 0), 1.7);
      mesh.bind(this.skeleton, new Matrix4());
      this.inner.add(mesh); this.meshes.push(mesh);
    }
    if (hat === "hat-lantern") {
      const geo = new PlaneGeometry(1, 1), glow = glowMaterial("#ff9a3c", 0.34);
      this.lampGlow = new Mesh(geo, glow); this.lampGlow.position.y = -LAMP_DROP * k0; this.lampGlow.scale.setScalar(0.34 * k0); this.lampGlow.renderOrder = 3;
      this.at.lamp.add(this.lampGlow); this.spare.push(geo, glow);
    } else if (hat === "hat-comet") {
      const r = hatRadius(b) * 1.5, geo = cometShape(r, kit.s, k0), fire = cometMaterial();
      this.comet = new Group(); this.comet.rotation.order = "ZXY"; this.comet.position.y = 0.06 * k0;
      const ball = new Mesh(geo, fire); ball.renderOrder = 3;
      this.comet.add(ball); this.at.hat.add(this.comet); this.spare.push(geo, fire);
      if (this.q > 0) {
        const halo = new Mesh(new PlaneGeometry(1, 1), glowMaterial("#ffb266", 0.4)); halo.position.set(0, 0, r); halo.scale.setScalar(0.2 * k0); halo.renderOrder = 4;
        this.comet.add(halo); this.spare.push(halo.geometry, halo.material);
      }
    }
    this.lids = lidTravel(shape); const h = hash(encodeLook(look)); this.seed = (h % 1000) / 37; this.habit = (h >>> 10) % 4; this.tilt = look.face === 2 ? 0.07 : 0;
    // Arms hang clear of the hips.
    this.outAngle = clamp(Math.asin(clamp((b.robe.w(0.55) + 0.055 - b.armX) / b.arm, 0, 0.8)), 0.1, 0.5) + 0.03;
    const tall: Record<number, number> = { 0: 0.02, 1: 0.03, 2: 0.07, 3: 0.09, 4: 0.09, 5: 0.03, 6: 0.09 };
    this.top = hat ? b.head.h * HAT.y + HAT_TOP[hat] * k0 : b.head.h + (tall[look.hair] ?? 0.05);
    // Hats and scarves are shown a little over life size, so they read from the shop door.
    this.show = this.stand === "hat" ? 3.05 : this.stand === "scarf" ? 1.05 : this.stand === "robe" ? 0.87 : 1;
    this.inner.scale.setScalar(this.show);
    if (this.stand === "hat") this.inner.position.y = (0.171 - headY(b)) * this.show;
    if (this.stand === "scarf") this.inner.position.y = (0.08 - b.hemY) * this.show;
  }

  /** Turned oak stand for the shop window. */
  private furniture({ matte, s }: Kit, b: Body) {
    const fix = (_p: Vector3, _u: number, _v: number, set: (n: number, w: number) => void) => set(B.root, 1), wood = { mat: "timber" as const };
    // Hats are shown much enlarged, so their stand is turned smaller to match.
    const k = this.stand === "hat" ? 0.57 : 1, floor = this.stand === "hat" ? headY(b) - 0.3 * k : this.stand === "scarf" ? b.hemY - 0.08 : 0, up = this.stand === "hat" ? headY(b) : b.neckY + 0.05, oak = "#4a3324", dark = "#2e231c";
    // Foot and post are one turning: v runs down the profile.
    const turned = (rings: [number, number][], c: string) => matte.add(grid(s(28, 16), rings.length - 1, (u, v, o) => { const [r, y] = rings[Math.round(v * (rings.length - 1))], a = u * Math.PI * 2; o.set(Math.sin(a) * r * k, y, Math.cos(a) * r * k); }, true), c, fix, wood);
    const post: [number, number][] = [[0.012, up]]; for (let i = 0; i <= 14; i++) { const t = i / 14; post.push([0.014 + 0.009 * bump(t, 0.12, 0.05) + 0.008 * bump(t, 0.5, 0.12) + 0.012 * bump(t, 0.88, 0.06), lerp(up, floor + 0.05 * k, t)]); }
    turned(post, oak);
    turned(([[0.02, 0.056], [0.05, 0.05], [0.058, 0.042], [0.085, 0.034], [0.125, 0.028], [0.135, 0.022], [0.132, 0.014], [0.145, 0.01], [0.145, 0], [0.01, 0]] as const).map(([r, y]) => [r, floor + y * k]), dark);
    if (this.stand === "hat") matte.add(blob(b.head.w * 0.93, b.head.h * 0.74, b.head.d * 0.93, s(24), s(14)), "#6b5c45", B.head, { at: mat([0, 0.02, 0]), mat: "cloth" });
    else {
      const neck = 0.3 * (b.neckY - b.hemY);
      matte.add(blob(b.radii[0] * 0.8, 0.035, b.radii[0] * 0.8, s(18), 8), oak, B.chest, { at: mat([0, neck + 0.015, 0]), ...wood });
      matte.add(blob(0.018, 0.021, 0.018, s(12), 8), STUFF.brass, B.chest, { at: mat([0, neck + 0.06, 0]), mat: "brass" });
    }
    // A tailor's form, cut off at the hips.
    if (this.stand === "scarf") matte.add(grid(s(28, 16), s(22, 12), (u, v, o) => { torsoAt(b, u * Math.PI * 2, lerp(b.neckY + 0.02, b.forkY + 0.12, v), 0, o); if (v === 1) { o.x *= 0.1; o.z *= 0.1; } }, true), "#6b5c45", fix, { mat: "cloth" });
  }

  speed(v: number) { this.want = Math.max(0, v); this.pet?.speed?.(v); }
  play(move: Move) { this.move = move; this.since = 0; }

  update(dt: number, t: number): void {
    tick(t); this.hushed = dt > 0 && t === this.lastT; this.lastT = t;
    const { at, rest, body: b, pose: p, sway: S } = this, time = t + this.seed, still = this.stand !== null;
    this.v += (this.want - this.v) * Math.min(1, dt * 14);
    const v = this.v, w = smooth(0.03, 0.7, v), idle = 1 - w, run = smooth(2.1, 3.8, v), planted = lerp(0.62, 0.42, run), stride = 0.9 * b.stride * lerp(0.62, 1, smooth(0.3, 1.3, v)) * (1 + 0.5 * run);
    const m = this.object.matrixWorld.elements, yaw = Math.atan2(m[8], m[10]), perched = this.pet?.seat === "shoulder", armed = this.wand !== null;
    let turn = Number.isNaN(this.yaw) || dt <= 0 ? 0 : (yaw - this.yaw) / dt;
    if (Math.abs(turn) > 14) turn = 0;
    this.yaw = yaw;

    // Everyday pose. In through the nose, a slower breath out.
    const breath = still ? 0 : Math.sin(time * 1.55 + 0.35 * Math.sin(time * 1.55)), lean = still ? 0 : weight(time) * idle;
    p.fill(0); this.clasped = 0;
    p[J.wand] = 1.92;
    this.rested = w > 0.5 ? 0 : this.rested + dt; this.said += (Number(this.object.userData.talking === true) - this.said) * Math.min(1, dt * 4);
    this.glance(dt, idle); this.fill(perched, armed, breath, w);
    if (this.move) {
      this.since += dt;
      if (this.since >= MOVE_TIME[this.move]) this.move = null; else act(this.move, this.since, p, perched, armed, Math.sin(this.outAngle));
    }
    const spun = dt > 0 ? (p[J.spin] - this.lastSpin) / dt : 0; this.lastSpin = p[J.spin];
    const swing = clamp(turn + spun, -6, 6), shuffle = smooth(0.35, 1.6, Math.abs(swing)) * idle;
    // One full stride is 2 pi, left heel down at 0. Turning on the spot takes small steps too.
    this.phase += dt * Math.PI * 2 * Math.min(2.6, (v * planted) / (2 * stride) + 1.25 * shuffle);
    const ph = this.phase, sn = Math.cos(ph), side = Math.sin(ph), late = Math.cos(ph - 0.3);
    p[J.aLx] = 0.02 + late * (0.3 + 0.25 * run) * w - 0.05 * idle; p[J.aLz] = this.outAngle + 0.06 * run - 0.03 * lean; p[J.fLx] = -0.24 - (0.1 - 0.17 * late) * w - 1.1 * run - 0.07 * Math.max(0, -lean);
    p[J.aRx] = 0.02 - late * (0.3 + 0.25 * run) * w - 0.05 * idle; p[J.aRz] = -this.outAngle - 0.06 * run - 0.03 * lean; p[J.fRx] = -0.24 - (0.1 + 0.17 * late) * w - 1.1 * run - 0.07 * Math.max(0, lean);

    // Where the feet go. They keep their place on the lane unless they are picked up.
    const air = p[J.toes], { soles, pitch, legs } = this, ball = 0.125 * b.boot, settling = 4 * w * idle;
    for (let e = 0; e < 2; e++) {
      const g = step((((ph / (Math.PI * 2) + e * 0.5) % 1) + 1) % 1, planted, this.foot), s = e ? -1 : 1, q = g.pitch * w * (1 + 0.5 * run) + air + (e ? p[J.stepUp] * 3 : 0); pitch[e] = q;
      // Up on the toes the ankle swings about the ball of the foot; on the heel it barely moves.
      const rise = q > 0 ? ball * Math.sin(q) - b.ankleY * (1 - Math.cos(q)) : 0, roll = q > 0 ? ball * (1 - Math.cos(q)) + b.ankleY * Math.sin(q) : b.ankleY * Math.sin(q) * 0.6;
      soles[e].set(s * b.footX * lerp(1.16, 0.72, w), b.ankleY + rise + g.y * ((0.045 + 0.12 * run) * w + 0.03 * shuffle) + 0.02 * settling * Math.abs(g.z) + (e ? p[J.stepUp] : 0), g.z * stride * w + roll + s * 0.03 * Math.sign(chance(this.seed)) * idle + (e ? p[J.step] : 0));
    }

    // Hips: over the standing leg, its side higher, and never further from a foot than the leg is long.
    const hipsX = lean * 0.46 * b.footX + side * 0.016 * w, hipsZ = p[J.step] * 0.55 - 0.02 * air, drop = 0.1 * lean + 0.05 * side * w, swivel = -0.1 * sn * w - 0.06 * lean, L = b.hipY - b.ankleY - 0.0025;
    let hipsY = b.hipY + p[J.up] - 0.006 - 0.022 * w - 0.035 * run - 0.004 * idle * Math.abs(lean) + ball * Math.sin(air) + 0.03 * run * Math.cos(2 * (ph - 2.9));
    for (let e = 0; e < 2; e++) { const s = e ? -1 : 1, dx = soles[e].x - hipsX - s * b.footX, dz = soles[e].z - hipsZ; hipsY = under(hipsY, soles[e].y + Math.sqrt(Math.max(0.01, L * L - dx * dx - dz * dz)) - s * b.footX * drop, 0.008); }
    const lift0 = dt > 0 && !Number.isNaN(this.lastUp) ? clamp((hipsY - this.lastUp) / dt, -3, 3) : 0; this.lastUp = hipsY;
    // The ribs answer the hips, and the head stays level over both.
    const bow = p[J.lean] + 0.035 * w + 0.13 * run, ribs = (-0.06 * lean - drop) * 0.5 + p[J.tilt] * 0.5;
    at.root.rotation.y = p[J.spin];
    at.hips.position.set(hipsX, hipsY, hipsZ); at.hips.rotation.set(bow * 0.35, swivel + p[J.yaw] * 0.3, drop);
    at.spine.rotation.set(bow * 0.3 + 0.004 * breath, -swivel * 0.9 + p[J.yaw] * 0.35, ribs); at.chest.rotation.set(bow * 0.35 - 0.017 * breath, -swivel * 0.9 + p[J.yaw] * 0.35, ribs);
    const over = bow * 0.9 - 0.012 * breath, round = -swivel * 0.72 + p[J.yaw] * 0.9, slant = (drop + ribs * 2) * 0.85;
    at.neck.rotation.set(p[J.headX] * 0.45 - over * 0.45, p[J.headY] * 0.42 - round * 0.45, p[J.headZ] * 0.45 - slant * 0.5);
    at.head.rotation.set(p[J.headX] * 0.55 - over * 0.45, p[J.headY] * 0.58 - round * 0.5, p[J.headZ] * 0.55 - slant * 0.5);
    // The skull rocks on the top of the spine, not about its own middle.
    this.spot.copy(NOD).applyEuler(at.head.rotation);
    at.head.position.set(rest.head.p[0] + NOD.x - this.spot.x, rest.head.p[1] + NOD.y - this.spot.y, rest.head.p[2] + NOD.z - this.spot.z);

    // Legs follow from that.
    const thighLong = b.hipY - b.kneeY, shinLong = b.kneeY - b.ankleY;
    for (let e = 0; e < 2; e++) {
      const s = e ? -1 : 1, r = this.spot.copy(soles[e]).sub(at.hips.position).applyQuaternion(this.q1.copy(at.hips.quaternion).invert()); r.x -= s * b.footX;
      const thigh = e ? at.thighR : at.thighL, shin = e ? at.shinR : at.shinL, turned = bendLeg(thigh, shin, r, thighLong, shinLong);
      // Soles lie flat on the lane however the hips are turned, toes a little out.
      (e ? at.footR : at.footL).quaternion.copy(shin.quaternion).premultiply(thigh.quaternion).premultiply(at.hips.quaternion).invert().multiply(this.q2.setFromAxisAngle(UPRIGHT, s * lerp(0.2, 0.08, w))).multiply(this.q2.setFromAxisAngle(OUT, pitch[e]));
      (e ? at.toeR : at.toeL).rotation.set(-Math.max(0, pitch[e]) * 0.85, 0, 0);
      legs[e].thigh = thigh.rotation.x; legs[e].shin = turned;
    }

    // Each skirt panel is pushed by its own leg; the rest is weight. Cloth trails a walk, is left behind by a turn and then winds past it, and lifts when it spins. The lower half does all of it later and further.
    const sx = pull(S.sx, clamp(v * 0.07, 0, 0.24) + clamp(this.want - v, -1.5, 1.5) * 0.16, 40, 5, dt), sx2 = pull(S.sx2, sx * 1.5, 30, 3.6, dt), sz = pull(S.sz, Math.cos(ph - 0.25) * 0.075 * w - drop * 0.6, 46, 6, dt), sz2 = pull(S.sz2, sz * 1.6, 32, 3.6, dt);
    const fl = pull(S.flare, p[J.flare] - lift0 * 0.1 + Math.min(0.22, swing * swing * 0.012), 70, 9, dt), fl2 = pull(S.flare2, fl * 1.4, 40, 5, dt), tw = pull(S.twist, clamp(swing * 0.065, -0.26, 0.26), 38, 5, dt), tw2 = pull(S.twist2, tw * 1.7, 26, 3.4, dt), tip = at.hips.rotation.x;
    for (let i = 0; i < 6; i++) {
      const panel = SKIRT[i], { thigh, shin } = legs[i % 2], s = Math.sin(panel.a), c = Math.cos(panel.a), face = i >> 1, hush = 0.012 * Math.sin(time * 1.3 + i * 0.9);
      const carried = face === 0 ? 0.3 : face === 1 ? 0.65 : 1, free = sx * carried - fl * c - tw * s + hush, free2 = sx2 * carried - fl2 * c - tw2 * s + hush * 1.8;
      const x = face === 0 ? Math.min(free, thigh * 0.98 - 0.045, 0.03) : face === 1 ? free + Math.min(0, thigh) * 0.72 + Math.max(0, thigh) * 0.3 : Math.max(free, thigh * 0.78 - 0.02, -0.04), late = pull(this.hems[i], free2 + (x - free) * 0.5, 52, 5.2, dt);
      const low = face === 0 ? Math.min(late, shin * 0.95 - 0.02, -0.03) : face === 1 ? Math.min(late, x * 0.7) + Math.max(0, shin) * 0.22 : Math.max(late, clamp(shin * 0.72, 0, 0.72) - 0.03, -0.08);
      at[panel.name].rotation.set(x - tip, 0, fl * s - tw * c + sz); at[panel.low].position.y = rest[panel.low].p[1] + clamp((soles[i % 2].y - b.ankleY) * 0.8, 0, 0.055) * w; at[panel.low].rotation.set(low - x, 0, (fl2 - fl) * s - (tw2 - tw) * c + sz2 - sz);
    }

    // Arms. Above the shoulder the collarbone does its share, and it rides on the breath.
    // Nobody carries both shoulders level.
    const calm = 0.016 * breath, slack = 0.09 * idle * Math.sign(this.seed % 2 - 1),  shrugL = 0.48 * p[J.L] * smooth(-0.3, 0.8, p[J.L + 2]), shrugR = 0.48 * p[J.R] * smooth(-0.3, 0.8, p[J.R + 2]);
    at.clavL.rotation.set(0, p[J.aLx] * 0.1, shrugL + calm - Math.max(0, slack)); at.clavR.rotation.set(0, -p[J.aRx] * 0.1, -shrugR - calm - Math.min(0, slack));
    at.armL.rotation.set(p[J.aLx], 0, p[J.aLz]); at.foreL.rotation.set(p[J.fLx], -0.2, 0); at.handL.rotation.set(0, -0.2, 0.05);
    at.armR.rotation.set(p[J.aRx], 0, p[J.aRz]); at.foreR.rotation.set(p[J.fRx], 0.2, 0); at.handR.rotation.set(0, 0.2, -0.05);
    reach(at.armL, at.foreL, at.handL, p, J.L, 1, b.arm); reach(at.armR, at.foreR, at.handR, p, J.R, -1, b.arm);
    // Sleeves keep going when the arm stops, and a wide one always tries to hang straight down.
    for (let e = 0; e < 2; e++) {
      const d = this.spot.set(0, -1, 0).applyQuaternion((e ? at.foreR : at.foreL).quaternion).applyQuaternion((e ? at.armR : at.armL).quaternion), c = this.cuffs[e], x = pull(c.x, d.x, 70, 6, dt) - d.x, z = pull(c.z, d.z, 70, 6, dt) - d.z;
      (e ? at.sleeveR : at.sleeveL).rotation.set(clamp(-0.55 * z + 0.06 * d.z, -0.3, 0.3), 0, clamp(0.55 * x, -0.3, 0.3));
    }
    at.capL.quaternion.identity().slerp(at.armL.quaternion, 0.5); at.capR.quaternion.identity().slerp(at.armR.quaternion, 0.5);
    this.close(0, perched ? GRIPS.perch : GRIPS.rest, perched ? GRIPS.perch : this.clasped > p[J.openL] ? GRIPS.clasp : GRIPS.open, Math.max(this.clasped, p[J.openL])); this.close(1, armed ? GRIPS.wand : GRIPS.rest, armed ? GRIPS.wand : this.clasped > p[J.openR] ? GRIPS.clasp : GRIPS.open, Math.max(this.clasped, p[J.openR]));
    this.grip.rotation.set(p[J.wand], 0, 0);
    this.express(dt, time);

    // Everything soft follows late: hair, hat, lamp, scarf.
    const nodX = p[J.headX], rollZ = p[J.headZ];
    const hx = pull(S.hx, v * 0.045 + lift0 * 0.06, 60, 6.5, dt), hz = pull(S.hz, swing * 0.035 - rollZ * 0.4, 90, 6, dt);
    at.hair.rotation.set(hx * 0.6 + 0.008 * Math.sin(time * 1.7), swing * -0.012, hz * 0.5);
    const tx = pull(S.tx, -hx * 1.5 - 0.03 * v, 60, 4.5, dt), tz = pull(S.tz, hz * 1.4 + 0.035 * Math.sin(time * 1.5), 60, 4.2, dt);
    at.hatMid.rotation.set(tx * 0.5, 0, tz * 0.7); at.hatTip.rotation.set(tx, 0, tz * 1.2 - lift0 * 0.05);
    const lx = pull(S.lx, v * 0.09 + 0.07 * Math.sin(time * 1.6), 42, 1.9, dt), lz = pull(S.lz, swing * 0.09 + sn * 0.16 * w + 0.09 * Math.sin(time * 1.27), 42, 1.9, dt);
    at.lamp.rotation.set(lx - nodX - HAT.tilt[0] - tx * 1.5, 0, lz - rollZ - HAT.tilt[2] - tz * 1.9);
    if (this.lampGlow) this.lampGlow.material.uniforms.uPower.value = 1.0 + 0.1 * Math.sin(t * 9.1) + 0.07 * Math.sin(t * 23.7);
    if (this.comet) this.comet.rotation.set(0.12 + 0.05 * Math.sin(t * 0.9), t * 1.75 + this.seed, -0.17);
    for (let e = 0; e < 2; e++) {
      let ax = e ? clamp(v * 0.055, 0, 0.2) : -0.02 - 0.03 * Math.abs(sn) * w, az = sz * 0.35 - tw * 0.3;
      const chain = this.tails[e], first = e ? B.b0 : B.f0;
      for (let i = 0; i < 5; i++) {
        const link = chain[i], gust = 0.035 + 0.05 * w;
        const x = pull(link.x, ax + (e ? 1 : -1) * (fl * 0.12 + 0.006) + Math.sin(time * 2.1 - i * 0.85 + e) * gust * (0.4 + i * 0.2), 95 - i * 9, 6, dt), z = pull(link.z, az + Math.sin(time * 1.45 - i * 0.7 + e * 2) * gust * 0.8 * (0.3 + i * 0.2), 80 - i * 8, 4.6, dt);
        this.bones[first + i].rotation.set(e ? Math.max(-0.015, x) : Math.min(0.02, x), 0, z);
        ax = lerp(ax, x, 0.35); az = lerp(az, z * 1.1, 0.6);
      }
    }

    this.wand?.update(dt, t);
    if (this.pet) this.carry(this.pet, dt, t, time, v);
    if (still) at.head.rotation.set(0, 0, 0);
  }

  /** What full hands do by themselves: a wand held ready at the waist, a pet carried on the fist. */
  private fill(perched: boolean, armed: boolean, breath: number, w: number) {
    const p = this.pose, clear = Math.sin(this.outAngle) * 0.8, sn = Math.cos(this.phase) * w;
    if (perched) ask(p, J.L, 1, clear + 0.2, -0.52 + 0.008 * breath, 0.58, 0.35, -1, -0.6, 0.3, 0.12, 1, -1, 0, 0.1);
    // Nobody stands like their neighbour: weight on one leg with the arms loose, one hand round the other wrist, or both behind the back.
    const spell = this.seed * 0.3 + this.rested / 17, n = Math.floor(spell), fold = this.stand || this.habit < 2 || (armed && perched) ? 0 : (this.hushed ? 1 : smooth(0, 0.09, spell - n) * smooth(1, 0.91, spell - n) * Number(chance(n) > -0.6)) * smooth(0.4, 0, w);
    if (fold > 0) {
      const b = this.body, L = b.arm, in3 = -b.armX / L, low = (b.forkY + 0.04 - armTop(b)) / L, far = (b.robe.f(0.5) + 0.075) / L, air = 0.005 * breath, both = !perched && !armed;
      if (both && this.habit === 2) {
        ask(p, J.L, fold, in3 + 0.02, low + 0.03 + air, far - 0.01, 0.6, -0.7, -0.5, -0.8, -0.6, 0.1, -0.25, 0.1, -1); ask(p, J.R, fold, in3 + 0.2, low + 0.1 + air, far + 0.055, 0.6, -0.7, -0.5, -0.93, -0.36, 0.05, -0.2, 0.1, -1); this.clasped = fold;
      } else if (both) {
        const back = -(b.robe.k(0.5) + 0.07) / L; ask(p, J.L, fold, in3 + 0.08, low + 0.1 + air, back, 0.5, -0.1, 0.2, -0.85, -0.5, 0, 0.1, 0, 1); ask(p, J.R, fold, in3 + 0.13, low + 0.14 + air, back - 0.06, 0.5, -0.1, 0.2, -0.85, -0.5, 0, 0.1, 0, 1); this.clasped = fold;
      }
    }
    // Talking is done with the hands as well.
    if (this.said > 0.01 && !(armed && perched)) { const beat = Math.sin(this.rested * 3.1) * 0.6 + Math.sin(this.rested * 5.3 + 1) * 0.4; ask(p, armed ? J.L : J.R, this.said, clear + 0.16 + 0.05 * beat, -0.56 + 0.07 * beat, 0.5, 0.4, -1, -0.5, 0.25 + 0.15 * beat, 0.12 + 0.2 * beat, 1, -0.55, 0.75, 0.15); p[armed ? J.openL : J.openR] = 0.7 * this.said; }
    if (armed) ask(p, J.R, 1, clear + 0.04, -0.58 + 0.008 * breath, 0.5 + 0.05 * sn, 0.35, -0.7, -1, -0.12, 0.05, 1, -1, 0, 0);
  }
  /** Eyes go first in one quick dart; the head follows if it is worth the trouble. */
  private glance(dt: number, idle: number) {
    const e = this.eyes, p = this.pose, S = this.sway;
    if (this.hushed) { e.x = e.y = 0; e.blink = 3; } else if ((e.left -= dt) < 0) {
      const n = ++e.n + this.seed, far = chance(n), was = e.x;
      // Every other look comes back to whoever is in front.
      if (e.n % 2) { e.x = far * 0.62; e.y = chance(n + 0.3) * 0.16 - 0.05; e.left = 0.9 + 0.8 * (1 + chance(n + 0.6)); } else { e.x = far * 0.05; e.y = 0; e.left = 1.6 + 1.5 * (1 + chance(n + 0.6)); }
      if (Math.abs(e.x - was) > 0.3) e.blink = Math.min(e.blink, 0.02);
    }
    // Somebody worth watching comes first. The street says how far round they are.
    const watch = clamp(Number(this.object.userData.watch) || 0, -1, 1), wide = Math.abs(e.x) > 0.14 ? 0.62 : 0.2, k = this.move ? 0 : lerp(0.35, 1, idle) * (1 - 0.6 * smooth(0, 0.2, Math.abs(watch)));
    p[J.gazeX] = watch + e.x * k; p[J.gazeY] = e.y * k;
    p[J.headY] = pull(S.look, watch * 0.85 + e.x * wide * k, 42, 11.5, dt); p[J.headX] = pull(S.nod, -e.y * 0.5, 36, 11, dt); p[J.headZ] = pull(S.roll, (chance(e.n + 0.8) * 0.05 + this.tilt) * idle, 14, 7, dt);
    p[J.smile] = 0.16 * (1 + chance(Math.floor(e.n / 3))) * idle; p[J.brow] = 0.0012 * chance(e.n + 0.2) * idle;
  }
  /** The face, as small departures from how it rests. */
  private express(dt: number, time: number) {
    const { at, rest, pose: p, eyes: e, lids } = this, quick = 1 - Math.exp(-dt * 45);
    // Eyes make up whatever the head has not turned yet, with the tiny restless corrections real ones make.
    const jump = Math.floor(time * 1.7); e.nowX += (clamp(p[J.gazeX] - p[J.headY] + 0.014 * chance(jump), -0.38, 0.38) - e.nowX) * quick; e.nowY += (clamp(p[J.gazeY] + p[J.headX] + 0.01 * chance(jump + 0.5), -0.3, 0.24) - e.nowY) * quick;
    at.irisL.rotation.set(-e.nowY, e.nowX, 0); at.irisR.rotation.set(-e.nowY, e.nowX, 0);
    // Shut in a twentieth of a second, open in three.
    if ((e.blink -= dt) < -0.24) e.blink = chance(time) > 0.7 ? 0.12 : 2.2 + 1.9 * (1 + chance(time + 0.5));
    const shut = e.blink < 0 ? smooth(0, 0.06, -e.blink) * (1 - smooth(0.09, 0.24, -e.blink)) : 0, squint = p[J.squint], follow = clamp(-e.nowY * 0.55, -0.06, 0.16);
    at.lidL.rotation.x = at.lidR.rotation.x = lerp(follow + 0.1 * squint * lids.shut, lids.shut, shut); at.lidLowL.rotation.x = at.lidLowR.rotation.x = lids.low * Math.max(shut, 0.6 * squint);
    // The clear front of the eye stands proud of the ball, so a shut lid presses it back.
    at.irisL.position.z = rest.irisL.p[2] - 0.0016 * shut; at.irisR.position.z = rest.irisR.p[2] - 0.0016 * shut;
    const brow = p[J.brow] - 0.0012 * shut; at.browL.position.y = rest.browL.p[1] + brow; at.browR.position.y = rest.browR.p[1] + brow * 0.8;
    const says = this.said * Math.max(0, Math.sin(time * 13) * 0.6 + Math.sin(time * 8.3 + 1) * 0.5) * smooth(-0.5, 0.3, Math.sin(time * 2.1)), smile = p[J.smile] - 0.35 * says;
    at.jaw.rotation.x = p[J.jaw] + 0.055 * says; at.lipUp.position.y = rest.lipUp.p[1] + 0.0012 * Math.max(0, smile) + 0.0008 * says;
    for (const n of CORNERS) { const s = n === "cornerL" ? 1 : -1, c = rest[n].p; at[n].position.set(c[0] + s * 0.0022 * smile, c[1] + 0.0036 * smile, c[2] - 0.0018 * smile); }
  }

  /** Bends the fingers of one hand, k of the way from one grip to another. Costs nothing while the hand is still. */
  private close(hand: 0 | 1, from: Grip, to: Grip, k: number) {
    if (this.held[hand] === k) return;
    this.held[hand] = k;
    const first = hand ? B.thumb0R : B.thumb0L, sign = hand ? 1 : -1;
    for (let d = 0; d < 5; d++) for (let i = 0; i < 3; i++) {
      const n = first + d * 3 + i, name = DIGITS[d];
      this.bones[n].quaternion.copy(this.still[n]).multiply(this.q1.setFromAxisAngle(ACROSS, sign * lerp(from[name][i], to[name][i], k)));
    }
    this.bones[first].quaternion.multiply(this.q1.setFromAxisAngle(OUT, -lerp(from.oppose, to.oppose, k)));
  }

  private carry(pet: Prop, dt: number, t: number, time: number, v: number) {
    const { at, body: b, q1, q2 } = this, o = pet.object;
    if (pet.seat === "shoulder") {
      // Stands upright on the closed hand however the arm turns.
      q1.identity(); for (const n of CARRYING) q1.multiply(at[n].quaternion);
      this.perch.quaternion.copy(q1.invert());
      // Turns with the body, not with the wrist.
      this.perch.quaternion.multiply(q2.copy(at.root.quaternion));
    } else {
      const lag = pull(this.sway.pet, v, 14, 6, dt), side = b.radii[5];
      if (pet.seat === "ground") o.position.set(side + 0.42, 0, 0.16 - lag * 0.07);
      else o.position.set(side + 0.34 + 0.08 * Math.sin(time * 0.9), headY(b) + 0.06 + 0.07 * Math.sin(time * 1.7), 0.02 - lag * 0.1 + 0.08 * Math.cos(time * 0.9));
      o.rotation.y = pet.seat === "ground" ? -0.12 : -0.25 + 0.15 * Math.sin(time * 0.7);
    }
    pet.update(dt, t);
  }

  wandTip(out: Vector3): Vector3 {
    if (this.wand) { this.wand.object.updateWorldMatrix(true, false); return this.wand.object.localToWorld(out.copy(this.tip)); }
    this.at.handR.updateWorldMatrix(true, false);
    return this.at.handR.localToWorld(out.set(0, -0.16 * this.body.hand, 0));
  }
  crown(out: Vector3): Vector3 {
    this.at.head.updateWorldMatrix(true, false);
    return this.at.head.localToWorld(out.set(0, this.top + 0.08, 0));
  }
  private clear() {
    for (const m of this.meshes) { this.inner.remove(m); m.geometry.dispose(); }
    this.meshes = [];
    this.lampGlow?.removeFromParent(); this.lampGlow = null; this.comet?.removeFromParent(); this.comet = null;
    for (const s of this.spare) s.dispose();
    this.spare = [];
  }
  dispose(): void {
    this.clear(); this.skeleton.dispose(); this.wand?.dispose(); this.pet?.dispose();
    this.wand = this.pet = null; this.object.removeFromParent();
  }
}

export function makeAvatar(look: Look, outfit: Outfit, q: Quality): AvatarActor {
  return new Wizard(look, outfit, q);
}

/** Sculpts the parts a wizard will need, one by one with a rest after each, and the body and robe of every other build, so that nothing later has to wait for them. */
export async function rehearse(look: Look, o: Outfit, q: Quality, rest: () => Promise<void>, everyBuild = false): Promise<void> {
  for (const body of everyBuild ? [look.body, ...[...BODIES.keys()].filter((n) => n !== look.body)] : [look.body]) {
    // Others may model while this rests, so each part sets its own table.
    const who = { ...look, body }, { b, world, hat, scarf } = plan(who, o), parts: ((k: Kit) => void)[] = [(k) => buildBody(k, b, who, o, q), (k) => buildRobe(k, b, who, o)];
    if (body === look.body) {
      parts.push((k) => buildHead(k, b, who), (k) => buildHair(k, b, who, hat !== null));
      if (hat) parts.push((k) => buildHat(k, b, hat, world[B.hat]));
      if (scarf) parts.push((k) => buildScarf(k, b, scarf));
    }
    for (const part of parts) { await rest(); part(table(world, q)); }
  }
  if (o.pet && !met.has(o.pet + q)) { met.add(o.pet + q); await rest(); makePet(o.pet, q).dispose(); }
}
/** Pets whose first and slowest modelling is over. */
const met = new Set<string>();

/** One garment on a small wooden stand, base at the origin, facing +Z. Robes stand about 1.3 m tall, scarves 1.1 m, hats 0.8 m. */
export function wearableProp(id: string, q: Quality): Prop {
  const kind = id.startsWith("hat-") ? "hat" : id.startsWith("scarf-") ? "scarf" : "robe";
  const outfit: Outfit = kind === "hat" ? { hat: id } : kind === "scarf" ? { scarf: id } : id.startsWith("guild-") ? { guild: id } : { robe: id };
  const colour: Record<string, number> = { "guild-cinderfox": 4, "guild-mossbear": 5, "guild-moonhare": 0, "guild-stormwhale": 4 };
  const dummy = new Wizard({ body: kind === "hat" ? 0 : 1, skin: 0, hair: 0, hairColor: 0, face: 0, robe: colour[id] ?? 0 }, outfit, q, kind);
  return { object: dummy.object, seat: "none", update: (dt, t) => dummy.update(dt, t), dispose: () => dummy.dispose() };
}
