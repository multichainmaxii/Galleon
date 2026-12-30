/** The chunky wizard: one skeleton, a few baked surfaces, and everything it can wear. */
import { Bone, Group, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Skeleton, SkinnedMesh, Sphere, Vector3, type Material } from "three";
import { BODIES, FACES, encodeLook, hash, type Look, type Outfit } from "@/lib/look";
import type { AvatarActor, Prop, Quality } from "../contracts";
import { makePet, makeWand } from "../props";
import { cloth, cometMaterial, glowMaterial, GLOSS, MATTE, tick } from "./cloth";
import { buildHat, buildScarf, cometShape, HAT_BENDS, HAT_TOP, LAMP_DROP, type HatId } from "./extras";
import { buildHair, buildHead, HEAD } from "./face";
import { act, chance, J, MOVE_TIME, newPose, pull, spring, type Move, type Spring } from "./motion";
import { B, BODY, EYE_YAW, FACE, HAT, NAMES, PARENT, hatRadius, headY, restPose, restWorld, type Body, type BoneName, type Joint } from "./rig";
import { buildRobe, robeId } from "./robes";
import { Batch, blob, clamp, lerp, lock, mat, segs, smooth, type Kit, type P3 } from "./sculpt";

const isHat = (id?: string): id is HatId => id === "hat-crumple" || id === "hat-lantern" || id === "hat-comet";
const isScarf = (id?: string): id is "scarf-candy" | "scarf-aurora" => id === "scarf-candy" || id === "scarf-aurora";
/** What to leave out when a garment is shown on a stand. */
type Stand = "robe" | "hat" | "scarf" | null;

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
  private seed = 0;
  private lid = -1;
  private gaze: P3 = [0, 0, 0];
  private outAngle = 0.4;
  private top = 1;
  private wandId?: string; private petId?: string;
  private wand: Prop | null = null; private pet: Prop | null = null;
  private readonly grip = new Group(); private readonly perch = new Group();
  private readonly tip = new Vector3();
  private readonly pose = newPose();
  private readonly sway: Record<"sx" | "sz" | "flare" | "hx" | "hz" | "tx" | "tz" | "lx" | "lz" | "look" | "nod" | "roll" | "pop" | "pet", Spring> = { sx: spring(), sz: spring(), flare: spring(), hx: spring(), hz: spring(), tx: spring(), tz: spring(), lx: spring(), lz: spring(), look: spring(), nod: spring(), roll: spring(), pop: spring(), pet: spring() };
  private readonly tails: { x: Spring; z: Spring }[][] = [0, 1].map(() => Array.from({ length: 5 }, () => ({ x: spring(), z: spring() })));
  private readonly q1 = new Quaternion(); private readonly q2 = new Quaternion();
  private want = 0; private v = 0; private phase = 0; private yaw = NaN; private lastUp = 0;
  private move: Move | null = null; private since = 0;

  constructor(look: Look, outfit: Outfit, private readonly q: Quality, private readonly stand: Stand = null) {
    this.bones = NAMES.map((n) => { const b = new Bone(); b.name = n; return b; });
    this.at = Object.fromEntries(NAMES.map((n, i) => [n, this.bones[i]])) as Record<BoneName, Bone>;
    for (const n of NAMES) { const up = PARENT[n]; (up ? this.at[up] : this.inner).add(this.at[n]); }
    this.skeleton = new Skeleton(this.bones, NAMES.map(() => new Matrix4()));
    this.object.add(this.inner);
    this.at.handR.add(this.grip); this.at.handL.add(this.perch);
    this.set(look, outfit);
    this.sway.pop.v = 0;
    for (let i = 0; i < 40; i++) this.update(0.033, i * 0.033);
  }

  set(look: Look, outfit: Outfit): void {
    const key = `${encodeLook(look)}|${outfit.robe}|${outfit.hat}|${outfit.scarf}|${outfit.guild}`;
    if (key !== this.key) { this.rebuild(look, outfit); if (this.key) this.sway.pop.v += 1.5; this.key = key; }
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
    this.grip.position.set(0, -0.075 * h, 0.035 * h);
    this.grip.scale.setScalar(1 / this.body.scale); this.perch.scale.setScalar(1 / this.body.scale);
  }

  private rebuild(look: Look, o: Outfit) {
    this.clear();
    const b = (this.body = BODY[BODIES[look.body]]), face = FACE[FACES[look.face]], hat = isHat(o.hat) ? o.hat : null, scarf = isScarf(o.scarf) ? o.scarf : null;
    const k0 = hatRadius(b) / 0.4;
    const bends = hat ? (HAT_BENDS[hat].map(([x, y, z], i) => (hat === "hat-lantern" && i === 2 ? [x, y, z] : [x * k0, y, z])) as [P3, P3, P3]) : undefined;
    this.rest = restPose(b, face, bends);
    const world = restWorld(this.rest), batch = () => new Batch(world);
    const kit: Kit = { matte: batch(), gloss: batch(), cloth: batch(), weave: batch(), s: segs(this.q), unchest: world[B.chest].clone().invert() };
    HEAD.at.copy(world[B.head]);
    const person = this.stand === null;
    if (person || this.stand === "robe") buildRobe(kit, b, look, o, person);
    if (person) { buildHead(kit, b, look); buildHair(kit, b, look, hat !== null); }
    if (hat && (person || this.stand === "hat")) buildHat(kit, b, hat, world[B.hat]);
    if (scarf && (person || this.stand === "scarf")) buildScarf(kit, b, scarf);
    if (this.stand) this.furniture(kit, b);

    NAMES.forEach((n, i) => {
      const j = this.rest[n], bone = this.at[n];
      bone.position.set(...j.p); bone.rotation.set(...(j.r ?? [0, 0, 0])); bone.scale.set(...(j.s ?? [1, 1, 1]));
      this.skeleton.boneInverses[i].copy(world[i]).invert();
    });
    const robe = robeId(o);
    const surfaces: [Batch, () => Material][] = [[kit.matte, MATTE], [kit.gloss, GLOSS], [kit.cloth, () => cloth(robe === "aurum" ? "aurum" : "tide")], [kit.weave, () => cloth("aurora")]];
    for (const [part, material] of surfaces) {
      const geo = part.build();
      if (!geo) continue;
      const mesh = new SkinnedMesh(geo, material());
      mesh.castShadow = part !== kit.gloss;
      mesh.boundingSphere = geo.boundingSphere = new Sphere(new Vector3(0, 0.95, 0), 1.7);
      mesh.bind(this.skeleton, new Matrix4());
      this.inner.add(mesh); this.meshes.push(mesh);
    }
    if (hat === "hat-lantern") {
      const geo = new PlaneGeometry(1, 1), mat2 = glowMaterial("#ffae45", 1.05);
      this.lampGlow = new Mesh(geo, mat2); this.lampGlow.position.y = -LAMP_DROP; this.lampGlow.scale.setScalar(0.95); this.lampGlow.renderOrder = 3;
      this.at.lamp.add(this.lampGlow); this.spare.push(geo, mat2);
    } else if (hat === "hat-comet") {
      const geo = cometShape(hatRadius(b) * 1.62, kit.s), fire = cometMaterial();
      this.comet = new Group(); this.comet.rotation.order = "ZXY";
      const ball = new Mesh(geo, fire); ball.renderOrder = 3;
      this.comet.add(ball); this.at.hat.add(this.comet); this.spare.push(geo, fire);
      if (this.q > 0) {
        const halo = new Mesh(new PlaneGeometry(1, 1), glowMaterial("#ffc766", 0.9)); halo.position.set(0, 0, hatRadius(b) * 1.62); halo.scale.setScalar(0.62); halo.renderOrder = 4;
        this.comet.add(halo); this.spare.push(halo.geometry, halo.material);
      }
    }
    this.lid = face.lid; this.gaze = face.gaze; this.seed = (hash(encodeLook(look)) % 1000) / 37;
    const reach = b.radii[3] * 0.4 + b.radii[4] * 0.6 + 0.07 * b.sleeve - b.armX;
    this.outAngle = clamp(Math.asin(clamp(reach / b.arm, 0, 0.8)), 0.3, 0.85);
    const tall: Record<number, number> = { 0: 0.06, 1: 0.08, 2: 0.13, 3: 0.24, 4: 0.3, 5: 0.09, 6: 0.17 };
    this.top = hat ? b.head.h * HAT.y + HAT_TOP[hat] : b.head.h + (tall[look.hair] ?? 0.1);
    this.inner.scale.setScalar(b.scale);
    if (this.stand === "hat") this.inner.position.y = (0.34 - headY(b)) * b.scale;
    if (this.stand === "scarf") this.inner.position.y = (0.08 - b.hemY) * b.scale;
  }

  /** Turned wooden stand for the shop window. */
  private furniture({ matte, gloss, s }: Kit, b: Body) {
    const fix = (_p: Vector3, _u: number, _v: number, set: (n: number, w: number) => void) => set(B.footL, 1);
    const floor = this.stand === "hat" ? headY(b) - 0.34 : this.stand === "scarf" ? b.hemY - 0.08 : 0, up = this.stand === "hat" ? headY(b) : b.neckY + 0.06;
    const wood = "#9a5a38", dark = "#6b3a2c";
    matte.add(blob(0.24, 0.05, 0.24, s(26), 7, (p) => { if (p.y < 0) p.y *= 0.4; }), dark, fix, { at: mat([0, floor + 0.02, 0]) });
    matte.add(blob(0.17, 0.045, 0.17, s(22), 6), wood, fix, { at: mat([0, floor + 0.062, 0]) });
    matte.add(lock([[0, up, 0], [0, floor + 0.05, 0]], (t) => 0.036 + 0.02 * Math.cos(t * 12) ** 2, { sides: s(12), steps: s(22, 12) }), wood, fix);
    if (this.stand === "hat") matte.add(blob(b.head.w * 0.9, b.head.h * 0.72, b.head.d * 0.9, s(24), s(14)), "#c98a5a", B.head, { at: mat([0, 0.03, 0]) });
    else { matte.add(blob(0.095, 0.06, 0.095, s(16), 8), wood, B.chest, { at: mat([0, b.neckY + 0.03 - (b.neckY - 0.3 * (b.neckY - b.hemY)), 0]) }); gloss.add(blob(0.05, 0.055, 0.05, s(12), 8), "#ffc53d", B.chest, { at: mat([0, 0.3 * (b.neckY - b.hemY) + 0.115, 0]) }); }
    if (this.stand === "scarf") matte.add(blob(b.radii[2] * 1.05, (b.neckY - b.hemY) * 0.3, b.radii[2] * 0.85, s(20), s(12), (p) => { p.x *= 1 - 0.3 * smooth(0, -1, p.y); }), "#c98a5a", B.chest, { at: mat([0, -0.01, 0]) });
  }

  speed(v: number) { this.want = Math.max(0, v); this.pet?.speed?.(v); }
  play(move: Move) { this.move = move; this.since = 0; }

  update(dt: number, t: number): void {
    tick(t);
    const { at, rest, body: b, pose: p, sway: S } = this, time = t + this.seed, still = this.stand !== null;
    this.v += (this.want - this.v) * Math.min(1, dt * 9);
    const v = this.v, w = smooth(0.03, 0.8, v), run = smooth(1.9, 3.6, v);
    this.phase += dt * Math.min(15.5, (v * 1.12) / (b.stride * b.scale));
    const ph = this.phase, sn = Math.sin(ph), cs = Math.cos(ph);
    const m = this.object.matrixWorld.elements, yaw = Math.atan2(m[8], m[10]);
    let turn = Number.isNaN(this.yaw) || dt <= 0 ? 0 : (yaw - this.yaw) / dt;
    if (Math.abs(turn) > 14) turn = 0;
    this.yaw = yaw;

    // Everyday pose.
    const perched = this.pet?.seat === "shoulder", armed = this.wand !== null, breath = Math.sin(time * 1.9), idle = 1 - w;
    const beat = Math.floor(time / 2.7), look = chance(beat) * idle, nod = chance(beat + 0.5) * idle;
    p.fill(0);
    p[J.aLx] = sn * 0.62 * w; p[J.aLz] = this.outAngle + 0.03 * breath + 0.1 * run; p[J.fLx] = -0.32 - 0.25 * w - 0.7 * run;
    p[J.aRx] = -sn * 0.62 * w; p[J.aRz] = -this.outAngle - 0.03 * breath - 0.1 * run; p[J.fRx] = -0.32 - 0.25 * w - 0.7 * run;
    if (perched) { p[J.aLx] = -0.3 + 0.05 * sn * w; p[J.aLz] = 1.02 + 0.02 * breath; p[J.fLx] = -0.1; p[J.fLz] = 0.62 + 0.03 * cs * w; }
    if (armed) { p[J.aRx] = -0.12 - sn * 0.3 * w; p[J.aRz] = -this.outAngle - 0.12; p[J.fRx] = -1.12 + 0.05 * breath; p[J.fRz] = -0.12; }
    p[J.up] = b.bounce * (0.045 + 0.035 * run) * Math.abs(cs) * w + 0.007 * breath * idle;
    p[J.lean] = 0.07 * w + 0.14 * run; p[J.tilt] = sn * 0.055 * w + Math.sin(time * 0.62) * 0.022 * idle; p[J.yaw] = -sn * 0.11 * w;
    p[J.wand] = 1.92; p[J.mouth] = 1;
    p[J.gazeX] = this.gaze[0] + look * 0.26; p[J.gazeY] = this.gaze[1] - nod * 0.1;
    p[J.headY] = pull(S.look, look * 0.24, 60, 11, dt) + sn * 0.07 * w; p[J.headX] = pull(S.nod, nod * 0.07, 60, 11, dt) - 0.05 * w; p[J.headZ] = pull(S.roll, chance(beat + 0.25) * 0.07 * idle, 40, 9, dt) - sn * 0.03 * w;
    if (this.move) {
      this.since += dt;
      if (this.since >= MOVE_TIME[this.move]) this.move = null; else act(this.move, this.since, p, perched, armed);
    }
    const rise = dt > 0 ? clamp((p[J.up] - this.lastUp) / dt, -3, 3) : 0; this.lastUp = p[J.up];
    const spinning = this.move === "admire" ? 5 * Math.sin(clamp((this.since - 0.12) / 0.95) * Math.PI) : 0;
    const swing = clamp(turn + spinning, -6, 6);

    // Body.
    const hy = rest.hips.p[1];
    at.hips.position.set(Math.sin(time * 0.62) * 0.01 * idle, hy + p[J.up], 0);
    at.hips.rotation.set(p[J.lean], p[J.yaw], p[J.tilt]);
    const pop = 1 + pull(S.pop, 0, 170, 11, dt);
    at.chest.scale.set((1 + 0.012 * breath) * (2 - pop), (1 + 0.008 * breath) * pop, (1 + 0.016 * breath) * (2 - pop));
    at.head.rotation.set(p[J.headX] - p[J.lean] * 0.6, p[J.headY], p[J.headZ] - p[J.tilt] * 0.7);
    at.head.position.set(rest.head.p[0], rest.head.p[1] + 0.004 * Math.sin(time * 1.9 - 0.7), rest.head.p[2]);

    // Skirt panels trail, swing and flare.
    const sx = pull(S.sx, clamp(v * 0.07, 0, 0.26), 70, 7, dt), sz = pull(S.sz, swing * -0.045 + sn * 0.09 * w, 85, 6.5, dt), fl = pull(S.flare, p[J.flare] - rise * 0.1, 110, 9, dt), hush = 0.018 * Math.sin(time * 1.3);
    at.skF.rotation.set(sx * 0.35 - fl * 0.5 - 0.1 * Math.abs(sn) * w + hush, 0, sz); at.skB.rotation.set(sx * 1.3 + fl * 0.5 + hush, 0, sz);
    at.skL.rotation.set(sx + 0.13 * -sn * w, 0, sz + fl * 0.5 + 0.02 * Math.sin(time * 1.1)); at.skR.rotation.set(sx + 0.13 * sn * w, 0, sz - fl * 0.5 + 0.02 * Math.sin(time * 1.1 + 1));

    // Feet stay on the lane unless it hops.
    const air = p[J.tuck], hop = air > 0 ? p[J.up] : 0;
    for (let e = 0; e < 2; e++) {
      const s = e ? -sn : sn, c = e ? -cs : cs, foot = e ? at.footR : at.footL, r = e ? rest.footR.p : rest.footL.p;
      foot.position.set(r[0], hop * 0.92 + Math.max(0, c) * (0.075 + 0.07 * run) * w + air * 0.02, s * b.stride * w);
      foot.rotation.set(w * (0.75 * Math.max(0, -s) * smooth(-0.6, 0.2, c) - 0.38 * Math.max(0, s)) + air * 0.55, 0, 0);
    }
    if (this.move === "admire") { at.footL.rotation.y = at.footR.rotation.y = p[J.yaw]; const c = Math.cos(p[J.yaw]), s = Math.sin(p[J.yaw]); at.footL.position.x = b.footX * c; at.footR.position.x = -b.footX * c; at.footL.position.z = -b.footX * s; at.footR.position.z = b.footX * s; }

    // Arms.
    at.armL.rotation.set(p[J.aLx], 0, p[J.aLz]); at.foreL.rotation.set(p[J.fLx], 0, p[J.fLz]); at.handL.rotation.set(perched ? 0 : -0.12, 0, 0);
    at.armR.rotation.set(p[J.aRx], 0, p[J.aRz]); at.foreR.rotation.set(p[J.fRx], 0, p[J.fRz]); at.handR.rotation.set(-0.12, 0, 0);
    const rl = 1 + p[J.reachL], rr = 1 + p[J.reachR];
    at.armL.scale.y = rl; at.handL.scale.y = 1 / rl; at.armR.scale.y = rr; at.handR.scale.y = 1 / rr;
    this.grip.rotation.set(p[J.wand], 0, 0);

    // Face.
    const every = 3.1 + (this.seed % 1.7), bt = time % every, bt2 = bt - 0.26, twice = chance(Math.floor(time / every)) > 0.45;
    const shut = Math.max(0, 1 - Math.abs(bt - 0.08) / 0.08, twice ? 1 - Math.abs(bt2 - 0.08) / 0.08 : 0);
    const lid = lerp(Math.min(0.5, this.lid + p[J.squint] * 0.75), 1.08, smooth(0, 1, shut));
    at.lidL.rotation.set(lid, -EYE_YAW * 2, 0, "YXZ"); at.lidR.rotation.set(lid, EYE_YAW * 2, 0, "YXZ");
    const gx = clamp(p[J.gazeX] - p[J.headY] * 0.15, -0.36, 0.36), gy = clamp(p[J.gazeY], -0.34, 0.3);
    at.irisL.rotation.set(-gy, gx - EYE_YAW * 0.55, 0); at.irisR.rotation.set(-gy, gx + EYE_YAW * 0.55, 0);
    const lift = p[J.brow] + 0.006 * nod - shut * 0.006;
    at.browL.position.y = rest.browL.p[1] + lift; at.browR.position.y = rest.browR.p[1] + lift * 0.8;
    const grin = p[J.mouth]; at.mouth.scale.set(0.5 + grin * 0.5, grin, 1);

    // Everything soft follows late: hair, hat, lamp, scarf.
    const nodX = at.head.rotation.x + p[J.lean], rollZ = at.head.rotation.z + p[J.tilt];
    const hx = pull(S.hx, v * 0.045 + rise * 0.06, 90, 7, dt), hz = pull(S.hz, swing * 0.035 - rollZ * 0.4, 90, 6, dt);
    at.hair.rotation.set(hx * 0.6 + 0.008 * Math.sin(time * 1.7), swing * -0.012, hz * 0.5);
    const tx = pull(S.tx, -hx * 1.5 - 0.03 * v, 60, 4.5, dt), tz = pull(S.tz, hz * 1.4 + 0.035 * Math.sin(time * 1.5), 60, 4.2, dt);
    at.hatMid.rotation.set(tx * 0.5, 0, tz * 0.7); at.hatTip.rotation.set(tx, 0, tz * 1.2 - rise * 0.05);
    const lx = pull(S.lx, v * 0.09 + 0.07 * Math.sin(time * 1.6), 42, 1.9, dt), lz = pull(S.lz, swing * 0.09 + sn * 0.16 * w + 0.09 * Math.sin(time * 1.27), 42, 1.9, dt);
    at.lamp.rotation.set(lx - nodX - HAT.tilt[0] - tx * 1.5, 0, lz - rollZ - HAT.tilt[2] - tz * 1.9);
    if (this.lampGlow) this.lampGlow.material.uniforms.uPower.value = 1.0 + 0.1 * Math.sin(t * 9.1) + 0.07 * Math.sin(t * 23.7);
    if (this.comet) this.comet.rotation.set(0.12 + 0.05 * Math.sin(t * 0.9), t * 1.75 + this.seed, -0.17);
    for (let e = 0; e < 2; e++) {
      let ax = e ? clamp(v * 0.055, 0, 0.2) : -0.02 - 0.03 * Math.abs(sn) * w, az = sz * 0.35 + swing * -0.012;
      const chain = this.tails[e], first = e ? B.b0 : B.f0;
      for (let i = 0; i < 5; i++) {
        const link = chain[i], gust = 0.035 + 0.05 * w;
        const x = pull(link.x, ax + (e ? 1 : -1) * (fl * 0.12 + 0.02) + Math.sin(time * 2.1 - i * 0.85 + e) * gust * (0.4 + i * 0.2), 95 - i * 9, 6, dt), z = pull(link.z, az + Math.sin(time * 1.45 - i * 0.7 + e * 2) * gust * 0.8 * (0.3 + i * 0.2), 80 - i * 8, 4.6, dt);
        this.bones[first + i].rotation.set(e ? Math.max(-0.015, x) : Math.min(0.02, x), 0, z);
        ax = lerp(ax, x, 0.35); az = lerp(az, z * 1.1, 0.6);
      }
    }

    this.wand?.update(dt, t);
    if (this.pet) this.carry(this.pet, dt, t, time, v);
    if (still) at.head.rotation.set(0, 0, 0);
  }

  private carry(pet: Prop, dt: number, t: number, time: number, v: number) {
    const { at, body: b, q1, q2 } = this, o = pet.object;
    if (pet.seat === "shoulder") {
      // Stands upright on the raised mitt however the arm turns.
      q1.copy(at.hips.quaternion).multiply(at.chest.quaternion).multiply(at.armL.quaternion).multiply(at.foreL.quaternion).multiply(at.handL.quaternion).invert();
      q2.copy(q1).multiply(at.hips.quaternion);
      this.perch.quaternion.copy(q2);
      this.perch.position.set(0, 0.062 * b.hand, 0).applyQuaternion(q2);
      this.perch.position.y -= 0.075 * b.hand;
    } else {
      const lag = pull(this.sway.pet, v, 14, 6, dt), side = b.radii[5] * b.scale;
      if (pet.seat === "ground") o.position.set(side + 0.42, 0, 0.16 - lag * 0.07);
      else o.position.set(side + 0.34 + 0.08 * Math.sin(time * 0.9), headY(b) * b.scale + 0.12 + 0.07 * Math.sin(time * 1.7), 0.02 - lag * 0.1 + 0.08 * Math.cos(time * 0.9));
      o.rotation.y = pet.seat === "ground" ? -0.12 : -0.25 + 0.15 * Math.sin(time * 0.7);
    }
    pet.update(dt, t);
  }

  wandTip(out: Vector3): Vector3 {
    if (this.wand) { this.wand.object.updateWorldMatrix(true, false); return this.wand.object.localToWorld(out.copy(this.tip)); }
    this.at.handR.updateWorldMatrix(true, false);
    return this.at.handR.localToWorld(out.set(0, -0.14 * this.body.hand, 0));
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

/** One garment on a small wooden stand, base at the origin, facing +Z. Robes stand about 1.3 m tall, scarves 1.1 m, hats 0.8 m. */
export function wearableProp(id: string, q: Quality): Prop {
  const kind = id.startsWith("hat-") ? "hat" : id.startsWith("scarf-") ? "scarf" : "robe";
  const outfit: Outfit = kind === "hat" ? { hat: id } : kind === "scarf" ? { scarf: id } : id.startsWith("guild-") ? { guild: id } : { robe: id };
  const colour: Record<string, number> = { "guild-cinderfox": 4, "guild-mossbear": 5, "guild-moonhare": 0, "guild-stormwhale": 4 };
  const dummy = new Wizard({ body: kind === "hat" ? 0 : 1, skin: 0, hair: 0, hairColor: 0, face: 0, robe: colour[id] ?? 0 }, outfit, q, kind);
  return { object: dummy.object, seat: "none", update: (dt, t) => dummy.update(dt, t), dispose: () => dummy.dispose() };
}
