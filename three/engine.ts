/** The one renderer on the site. Only ever load this with a dynamic import. */
import { makeAvatar, rehearse } from "./avatar";
import type { Quality } from "./contracts";
import { makeFx } from "./fx";
import { makeHall } from "./halls";
import { makeShop } from "./shops";
import { runStreet, type StreetHandle } from "./world/run";

export type { StreetHandle } from "./world/run";
export function createStreet(canvas: HTMLCanvasElement, opts: { quality: Quality; reducedMotion: boolean; onSlow?: () => void }): Promise<StreetHandle> {
  return runStreet(canvas, opts, {
    avatar: makeAvatar, rehearse, fx: makeFx,
    building: (id, q) => (id === "wands" || id === "pets" || id === "robes" ? makeShop(id, q) : makeHall(id, q)),
  });
}
