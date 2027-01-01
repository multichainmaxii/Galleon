/** Name plates over neighbours and shopkeepers: the two nearest at most, never one on top of the other, and always big enough to read. */
import { PerspectiveCamera, Vector3, type Sprite } from "three";

export type Tag = { sprite: Sprite; /** Top of the hat or hair it belongs to. */ crown: Vector3; /** Whether its owner is somebody worth naming just now. */ asks: boolean; shown: number; far: number; x: number; y: number; w: number; h: number };
const all: Tag[] = [], picked: Tag[] = [], v = new Vector3();
/** Metres from the lens, and CSS pixels high. Nearer than this they stand between us and my wizard. */
const NEAR = 3.2, FAR = 13, LOW = 24, HIGH = 34, GAP = 12;

export function addTag(sprite: Sprite): Tag {
  const tag: Tag = { sprite, crown: new Vector3(), asks: false, shown: 0, far: 0, x: 0, y: 0, w: 0, h: 0 };
  sprite.visible = false; all.push(tag); return tag;
}
export function dropTag(tag: Tag): void { all.splice(all.indexOf(tag), 1); tag.sprite.removeFromParent(); tag.sprite.material.map?.dispose(); tag.sprite.material.dispose(); }

/** Once a frame, after everybody has moved. */
export function settleTags(dt: number, camera: PerspectiveCamera): void {
  const W = window.innerWidth, H = window.innerHeight, metre = H / (2 * Math.tan((camera.fov * Math.PI) / 360)); picked.length = 0;
  for (const t of all) {
    t.far = t.crown.distanceTo(camera.position); if (!t.asks || t.far < NEAR || t.far > FAR) continue;
    t.h = Math.min(HIGH, Math.max(LOW, (0.24 * metre) / t.far)); t.w = t.h * 4.8 * (t.sprite.userData.wide as number);
    v.copy(t.crown); v.y += 0.18 + (t.h * t.far) / metre / 2; v.project(camera); if (v.z > 1) continue; t.x = (v.x * 0.5 + 0.5) * W; t.y = (0.5 - v.y * 0.5) * H;
    if (t.x < t.w / 2 + 4 || t.x > W - t.w / 2 - 4) continue;
    let i = picked.length; while (i > 0 && picked[i - 1].far > t.far) i--; picked.splice(i, 0, t);
  }
  const [a, b] = picked; if (b) picked.length = Math.abs(a.x - b.x) < (a.w + b.w) / 2 + GAP && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + GAP ? 1 : 2;
  for (const t of all) {
    t.shown = Math.min(1, Math.max(0, t.shown + (picked.includes(t) ? dt : -dt) * 4)); t.sprite.visible = t.shown > 0.01; if (!t.sprite.visible) continue;
    const high = (t.h * t.far) / metre; t.sprite.material.opacity = t.shown; t.sprite.scale.set(high * 4.8, high, 1); t.sprite.position.copy(t.crown); t.sprite.position.y += 0.18 + high / 2;
  }
}
