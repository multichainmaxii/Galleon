/** Regulars who keep the Row busy. They are always marked demo, and their ids are not addresses. */
import type { Look, Outfit, Wizard } from "./look";
import type { Owl } from "./types";

const look = (body: number, skin: number, hair: number, hairColor: number, face: number, robe: number): Look => ({ body, skin, hair, hairColor, face, robe });
const cast: [name: string, look: Look, outfit: Outfit][] = [
  ["Dottie Jinglewhisk", look(0, 1, 2, 5, 0, 2), { pet: "pet-clinkling", hat: "hat-crumple", wand: "wand-toffee", scarf: "scarf-candy" }],
  ["Barnaby Glowpocket", look(3, 3, 0, 1, 4, 1), { robe: "robe-aurum", wand: "wand-emberheart", guild: "guild-mossbear" }],
  ["Lark Tumblesocks", look(2, 0, 3, 2, 3, 3), { hat: "hat-lantern", pet: "pet-toad", guild: "guild-stormwhale" }],
  ["Madame Plushfire", look(1, 4, 4, 4, 1, 0), { hat: "hat-comet", robe: "robe-tidesilk", pet: "pet-dragon" }],
  ["Ozzy Butterspark", look(0, 5, 6, 3, 0, 5), { wand: "wand-bramble", scarf: "scarf-aurora", guild: "guild-cinderfox" }],
  ["Nim Velvetwobble", look(2, 2, 1, 7, 2, 4), { pet: "pet-moonmoth", guild: "guild-moonhare", wand: "wand-tidebell" }],
  ["Hector Puddingstone", look(3, 1, 0, 0, 4, 3), { pet: "pet-owl", robe: "robe-plum", hat: "hat-crumple" }],
  ["Saskia Zinglebright", look(1, 3, 5, 6, 0, 2), { wand: "wand-stormfork", scarf: "scarf-aurora", hat: "hat-lantern" }],
  ["Pockets Merriwink", look(2, 4, 2, 1, 1, 1), { pet: "pet-cat", scarf: "scarf-candy", guild: "guild-cinderfox" }],
  ["Aurelio Fogbutton", look(1, 0, 6, 4, 5, 4), { wand: "wand-firstlight", robe: "robe-tidesilk", hat: "hat-crumple" }],
  ["Greta Snapdazzle", look(0, 2, 3, 5, 3, 0), { pet: "pet-dragon", wand: "wand-stormfork", guild: "guild-stormwhale" }],
  ["Moss Tiddlywick", look(3, 5, 1, 2, 2, 5), { guild: "guild-mossbear", pet: "pet-toad", scarf: "scarf-candy" }],
  ["Coco Lanternlark", look(2, 3, 4, 0, 5, 2), { hat: "hat-comet", wand: "wand-tidebell", pet: "pet-owl" }],
  ["Rufus Gildersnooze", look(0, 0, 5, 3, 2, 1), { robe: "robe-plum", pet: "pet-clinkling", guild: "guild-moonhare" }],
];
export const DEMO_WIZARDS: readonly Wizard[] = cast.map(([name, l, outfit], i) =>
  ({ wallet: `demo-${String(i + 1).padStart(2, "0")}`, name, look: l, outfit, demo: true }));

const notes: [from: number, to: number | null, text: string, minutesAgo: number][] = [
  [0, null, "My Clinkling has learned to jingle in tune. Come and hear the encore!", 4],
  [3, null, "Cinderpip hiccupped and lit every lantern on the Row at once. You are welcome.", 11],
  [6, 1, "Barnaby, that gold robe can be seen from the moon. Magnificent work.", 19],
  [5, null, "Moonhares, gather by the Ember Vault at lamp-up. Bring your best scarves.", 33],
  [12, 7, "Saved you a warm spot by the green fire, Saskia.", 47],
  [9, null, "The First Light is humming again. Something splendid is about to happen.", 62],
];
/** `now` is unix seconds, passed in so the owls always look recent. */
export const demoOwls = (now: number): Owl[] => notes.map(([from, to, text, ago], i) => ({
  id: `demo-owl-${i + 1}`, kind: to === null ? "street" : "wizard", from: DEMO_WIZARDS[from].wallet, fromName: DEMO_WIZARDS[from].name,
  to: to === null ? null : DEMO_WIZARDS[to].wallet, text, time: Math.floor(now) - ago * 60, demo: true,
}));
