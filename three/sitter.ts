/** Which part of the wizard the builder has open, so the camera can come in for a face and stand back for a build. Nothing here needs 3D, so the page can load it at once. */
export type Sitting = "shape" | "hair" | "face" | "clothes";
let now: Sitting | null = null, heard: (() => void) | null = null;
export const sitter = {
  part: () => now,
  show(part: Sitting | null) { if (part === now) return; now = part; heard?.(); },
  /** The camera listens. */ listen(fn: (() => void) | null) { heard = fn; },
};
