/** For the picture scripts: stands a wizard still and calm, and cuts it into the parts a picture is laid together from. Runs in the browser. */
import * as T from "three";
import { matIndex } from "@/three/surface";
import { makeAvatar, plan, table } from "@/three/avatar";
import { buildBody } from "@/three/avatar/body";
import { buildHat, buildScarf } from "@/three/avatar/extras";
import { buildHair } from "@/three/avatar/hair";
import { buildHead } from "@/three/avatar/head";
import { ask, J, newPose, reach } from "@/three/avatar/motion";
import { armTop, B, DIGITS, headY, SKIRT, waistY } from "@/three/avatar/rig";
import { buildRobe } from "@/three/avatar/robes";

const V3 = (...a) => new T.Vector3(...a), HANDS = new Set(["L", "R"].flatMap((s) => [B[`hand${s}`], ...DIGITS.flatMap((d) => [0, 1, 2].map((i) => B[`${d}${i}${s}`]))])), SKIN = matIndex("skin"), HIDE = matIndex("leather"), BRASS = matIndex("brass");
/**
 * Which part of the wizard every vertex belongs to, one list for each of its surfaces. The same makers are called in the order makeAvatar calls them, and the lengths are noted.
 *   robe, boots and all     belt  strap and pouch, which starter robes lose under guild colours     sash  guild colours     trim  collar and cuffs of a starter robe under them
 *   hand     neck     head  with brows, beard and glasses     hair     top  hat or scarf
 */
function tags(look, o) {
  const { b, hat, scarf, world } = plan(look, o), kit = table(world, 2), all = [kit.matte, kit.cloth, kit.weave], out = all.map(() => []), size = (k) => k.pos.length / 3;
  // Cloth comes part by part, the coat first and its trim second. Under guild colours a starter robe's trim is dyed to match.
  const cloth = [], stamp = kit.matte.stamp; kit.matte.stamp = function (...a) { stamp.apply(this, a); cloth.push(size(this)); };
  let sash = Infinity; const add = kit.matte.add; kit.matte.add = function (...a) { sash = Math.min(sash, size(this)); add.apply(this, a); };
  const bone = (k, i) => { let n = 0; for (let j = 1; j < 4; j++) if (k.sw[i * 4 + j] > k.sw[i * 4 + n]) n = j; return k.si[i * 4 + n]; }, belt = !o.robe && !o.guild, waist = waistY(b);
  const part = (make, tag) => { const from = all.map(size); make(); all.forEach((k, n) => { for (let i = from[n]; i < size(k); i++) out[n].push(typeof tag === "string" ? tag : tag(k, i)); }); };
  part(() => buildRobe(kit, b, look, o), (k, i) => (k === kit.matte && i >= sash ? "sash" : k === kit.matte && !o.robe && o.guild && i >= cloth[0] && i < cloth[1] ? "trim" : belt && (k.mats[i] === HIDE || (k.mats[i] === BRASS && k.pos[i * 3 + 2] > 0.06 && Math.abs(k.pos[i * 3 + 1] - waist) < 0.1 && Math.abs(k.pos[i * 3] - 0.02) < 0.035 && k.pos[i * 3 + 1] > waist - 0.035)) ? "belt" : "robe"));
  delete kit.matte.add; delete kit.matte.stamp;
  part(() => buildBody(kit, b, look, o, 2), (k, i) => (k.mats[i] === SKIN && k.pos[i * 3 + 1] > armTop(b) ? "neck" : k.mats[i] === SKIN || HANDS.has(bone(k, i)) ? "hand" : "robe"));
  part(() => buildHead(kit, b, look), (k, i) => (k.mats[i] !== SKIN ? "head" : bone(k, i) === B.neck ? "neck" : [0, 1, 2, 3].some((j) => k.si[i * 4 + j] === B.neck && k.sw[i * 4 + j] > 0.02) ? "jaw" : "head"));
  part(() => buildHair(kit, b, look, hat !== null), "hair");
  if (hat) part(() => buildHat(kit, b, hat, world[B.hat]), "top");
  if (scarf) part(() => buildScarf(kit, b, scarf), "top");
  return { b, lists: out.filter((l) => l.length) };
}

const ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
/** Only hides what is at least `gap` metres behind it. */
const hider = (gap) => { const m = new T.MeshBasicMaterial({ colorWrite: false }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\nvec4 deep = projectionMatrix * (mvPosition - vec4(0., 0., ${gap.toFixed(3)}, 0.)); gl_Position.z = deep.z / deep.w * gl_Position.w;`); }; m.customProgramCacheKey = () => `hider${gap}`; return m; };
/** A sash lies over the cape in the picture, so the robe only hides what goes round behind. Hair combed flat is as good as on the skull, which is painted there in the street and bald here. */
const hide = hider(0), past = { sash: hider(0.16), hair: hider(0.012) };

/** gaze: how far to the wizard's left the eyes look. raise: where a full hand is held, [out, up, forward] from the shoulder in arm lengths; left alone if not given. */
export function person(scene, [look, outfit], { gaze = 0.28, wand: raiseR, pet: raiseL } = {}) {
  const { b, lists } = tags(look, outfit), who = makeAvatar(look, outfit, 2), o = who.object, bone = (n) => o.getObjectByName(n), meshes = []; o.traverse((m) => { if (m.isSkinnedMesh) meshes.push(m); });
  const own = meshes.filter((m) => m.skeleton.bones.length === who.skeleton.bones.length && m.skeleton === who.skeleton);
  // Everybody lets their arms hang, and the clock stands still until the cloth does.
  who.habit = 0; for (let i = 0; i < 90; i++) who.update(1 / 30, 1);
  for (const n of ["hips", "spine", "chest", "neck", "head", "hair", "hatMid", "hatTip", "jaw", "clavL", "clavR", "lidL", "lidR", "lidLowL", "lidLowR", ...["L", "R"].flatMap((s) => [`thigh${s}`, `shin${s}`, `foot${s}`, `toe${s}`]), ...SKIRT.flatMap((s) => [s.name, s.low])]) bone(n).rotation.set(0, 0, 0);
  for (const n of ["head", "cornerL", "cornerR", "lipUp", "browL", "browR"]) bone(n).position.set(...who.rest[n].p); bone("hips").position.set(0, b.hipY, 0);
  for (const n of ["irisL", "irisR"]) bone(n).rotation.set(0, gaze, 0);
  const wand = who.wand?.object ?? null, perch = who.perch, p = newPose();
  const hold = (s, at, e, where, elbow, points, palm) => { ask(p, at, 1, ...where, ...elbow, ...points, ...palm); reach(bone(`arm${s}`), bone(`fore${s}`), bone(`hand${s}`), p, at, e, b.arm); bone(`cap${s}`).quaternion.identity().slerp(bone(`arm${s}`).quaternion, 0.5); bone(`sleeve${s}`).rotation.set(0, 0, 0); };
  if (wand && raiseR) hold("R", J.R, -1, raiseR, [0.5, -1, -0.5], [-0.1, 0.55, 1], [-1, 0, 0]);
  if (outfit.pet && raiseL) hold("L", J.L, 1, raiseL, [0.5, -1, -0.5], [-0.3, 0.15, 1], [-1, 0, 0.1]);
  // The comet is caught passing behind, high enough to show its whole tail.
  who.comet?.rotation.set(0.62, 4.45, 0);
  scene.add(o);
  const parts = {}; own.forEach((m, n) => {
    const ix = m.geometry.index.array, of = lists[n], sets = {}; if (of.length !== m.geometry.attributes.position.count) throw new Error("The parts do not add up.");
    // The underside of the jaw goes with the head and with the neck, so no crack shows between their pictures.
    for (let i = 0; i < ix.length; i += 3) for (const t of of[ix[i]] === "jaw" ? ["head", "neck"] : [of[ix[i]]]) (sets[t] ??= []).push(ix[i], ix[i + 1], ix[i + 2]);
    for (const [t, list] of Object.entries(sets)) { const g = m.geometry.clone(); g.setIndex(list); const s = new T.SkinnedMesh(g, m.material); s.userData.paint = m.material; s.castShadow = s.receiveShadow = true; s.frustumCulled = false; s.bind(m.skeleton, new T.Matrix4()); m.parent.add(s); (parts[t] ??= []).push(s); }
    m.visible = false;
  });
  o.updateMatrixWorld(true);
  const mine = new Set([...Object.values(parts).flat(), ...own]), extras = []; o.traverse((m) => { if ((m.isMesh || m.isPoints) && !mine.has(m)) { let kind = "hat"; for (let q = m; q; q = q.parent) { if (q === wand) kind = "wand"; if (q === who.pet?.object) kind = "pet"; } extras.push([m, kind, m.visible]); } });
  return { body: b, hy: headY(b), perch: outfit.pet ? perch.getWorldPosition(V3()) : null, wand,
    /** show: in colour. under: hides what is behind it. cast: only throws a shadow. */
    pose(show, under = [], cast = [], extra = "") { for (const [t, list] of Object.entries(parts)) for (const s of list) { const on = show.includes(t), u = under.includes(t), c = cast.includes(t); s.visible = on || u || c; s.material = on ? s.userData.paint : u ? (show[0] === "sash" ? t !== "hand" : t === "head") && past[show[0]] || hide : ghost; s.renderOrder = on ? 0 : -9; } for (const [m, kind, was] of extras) m.visible = was && kind === extra; },
    done() { o.removeFromParent(); for (const s of Object.values(parts).flat()) s.geometry.dispose(); who.dispose(); } };
}

/** Whatever got darker between `bare` and `full` and is not covered by the layer itself is the layer's shade: it is added to the cover of `px`, up to `most`. Marks no more than `speck` pixels across are left out. */
export function shade(px, full, bare, w, most, speck) {
  const n = px.length / 4, s = new Float32Array(n).fill(1), y = (p, j) => p[j] * 0.3 + p[j + 1] * 0.6 + p[j + 2] * 0.1;
  for (let i = 0; i < n; i++) { const a = px[i * 4 + 3], was = y(bare, i * 4) * (1 - a); if (a > 0.9) continue; s[i] = was < 0.012 ? 0 : Math.min(most, Math.max(0, 1 - Math.max(0, y(full, i * 4) - y(px, i * 4)) / was)); }
  // Specks and hairlines are where two exposures or two faces do not quite meet, not shade.
  for (let i = 0; i < n; i++) {
    const a = px[i * 4 + 3]; if (a > 0.9) continue; let k = s[i];
    for (let d = 1; d <= speck && k > 0.05; d++) k = Math.min(k, Math.max(s[i - d] ?? 0, s[i + d] ?? 0), Math.max(s[i - d * w] ?? 0, s[i + d * w] ?? 0));
    if (k > 0.05) px[i * 4 + 3] = 1 - (1 - a) * (1 - k);
  }
}
