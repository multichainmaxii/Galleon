/** A wizard must stay cheap enough for a street of them, whatever they put on. Wands and pets are counted elsewhere. */
import { Mesh } from "three";
import { expect, it } from "vitest";
import { BODIES, FACES, HAIRS, type Look, type Outfit } from "@/lib/look";
import type { Quality } from "../contracts";
import { makeAvatar } from "./index";

const ROBES = [undefined, "robe-plum", "robe-tidesilk", "robe-aurum"], HATS = [undefined, "hat-crumple", "hat-lantern", "hat-comet"], SCARVES = [undefined, "scarf-candy", "scarf-aurora"], GUILDS = [undefined, "guild-cinderfox", "guild-mossbear", "guild-moonhare", "guild-stormwhale"];
/** Triangles for a fully dressed wizard, and for an average one. */
const MOST: Record<Quality, [worst: number, mean: number]> = { 2: [46500, 39800], 1: [23000, 20000], 0: [9500, 8500] };

it.each([2, 1, 0] as const)("keeps to its triangles at quality %i", (q) => {
  let sum = 0, n = 0, worst = 0, who = "";
  // Steps through the wardrobe out of time with itself, so every pair of choices comes up somewhere.
  for (let i = 0; i < 120; i++) {
    const look: Look = { body: i % BODIES.length, face: (i * 5 + (i >> 3)) % FACES.length, hair: (i * 3 + (i >> 2)) % HAIRS.length, hairColor: 0, skin: 0, robe: 0 };
    const outfit = { robe: ROBES[(i >> 1) % 4], hat: HATS[(i * 3 + (i >> 4)) % 4], scarf: SCARVES[i % 3], guild: GUILDS[(i * 2) % 5] } as Outfit, one = makeAvatar(look, outfit, q);
    let t = 0, calls = 0; one.object.traverse((o) => { if (o instanceof Mesh) { calls++; t += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
    one.dispose(); sum += t; n++; if (t > worst) { worst = t; who = `${JSON.stringify(look)} ${JSON.stringify(outfit)}`; }
    expect(calls).toBeLessThanOrEqual(5);
  }
  expect(worst, who).toBeLessThanOrEqual(MOST[q][0]); expect(sum / n).toBeLessThanOrEqual(MOST[q][1]);
}, 60000);
