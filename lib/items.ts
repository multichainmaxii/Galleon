/** The whole catalogue. Ids go on chain in memos: never rename or reuse one. */
export type Rarity = "common" | "rare" | "legendary";
export type Slot = "wand" | "pet" | "robe" | "hat" | "scarf" | "guild";
export type ShopId = "wands" | "pets" | "robes";
export type Item = {
  id: string;
  name: string;
  shop: ShopId;
  slot: Slot;
  rarity: Rarity;
  /** Whole $GALLEON burned. */
  price: number;
  /** Fixed supply, counted from the chain. */
  limit?: number;
  blurb: string;
};

const item = (id: string, name: string, shop: ShopId, slot: Slot, rarity: Rarity, price: number, blurb: string, limit?: number): Item =>
  ({ id, name, shop, slot, rarity, price, blurb, ...(limit ? { limit } : {}) });

export const ITEMS: readonly Item[] = [
  item("wand-bramble", "Bramble Twist", "wands", "wand", "common", 10_000, "A springy briar with one stubborn leaf. Keen, loyal, slightly ticklish."),
  item("wand-toffee", "Toffee Swirl", "wands", "wand", "common", 15_000, "Barley-sugar twist with a caramel glow. Casts sweetly."),
  item("wand-tidebell", "Tidebell", "wands", "wand", "rare", 75_000, "A curl of sea glass with a silver bell. Rings before anything marvellous."),
  item("wand-stormfork", "Stormfork", "wands", "wand", "rare", 120_000, "Two prongs and a private thundercloud between them."),
  item("wand-emberheart", "Emberheart", "wands", "wand", "legendary", 750_000, "Charred oak around a live green ember. It hums when gold is near."),
  item("wand-firstlight", "The First Light", "wands", "wand", "legendary", 2_500_000, "A captured sunrise in a brass cage. Twenty-five exist, and that is that.", 25),

  item("pet-owl", "Pudding the Owl", "pets", "pet", "common", 25_000, "Round, punctual and enormously pleased with you."),
  item("pet-cat", "Soot the Cat", "pets", "pet", "common", 25_000, "Owns the Row. Permits you to walk on it."),
  item("pet-toad", "Sir Burble", "pets", "pet", "common", 20_000, "A distinguished toad. The bow tie was his idea."),
  item("pet-clinkling", "Clinkling", "pets", "pet", "rare", 200_000, "A roly-poly armoured in brass coins. Jingles when it is happy, so it jingles always."),
  item("pet-dragon", "Cinderpip", "pets", "pet", "legendary", 1_000_000, "A baby dragon, warm as a teapot. Hiccups green fire."),
  item("pet-moonmoth", "The Moon Moth", "pets", "pet", "legendary", 3_000_000, "Wings like stained glass at midnight. Only fifteen ever hatched.", 15),

  item("robe-plum", "Plum Duffle Robe", "robes", "robe", "common", 15_000, "Big toggles, deep pockets, deeper purple."),
  item("robe-tidesilk", "Tidesilk Robe", "robes", "robe", "rare", 90_000, "Teal silk that ripples even when you stand still."),
  item("robe-aurum", "Robe of Running Gold", "robes", "robe", "legendary", 1_500_000, "Woven molten and never quite set. Forty were cut.", 40),
  item("hat-crumple", "Crumple Hat", "robes", "hat", "common", 12_000, "Bent in all the right places."),
  item("hat-lantern", "Lantern Hat", "robes", "hat", "rare", 80_000, "A tiny lamp swings from the tip. Never lost, always admired."),
  item("hat-comet", "Comet Crown", "robes", "hat", "legendary", 900_000, "A small comet circles your head. It chose you."),
  item("scarf-candy", "Humbug Scarf", "robes", "scarf", "common", 8_000, "Striped, squashy, seven feet long."),
  item("scarf-aurora", "Aurora Scarf", "robes", "scarf", "rare", 60_000, "Northern lights, knitted."),
  item("guild-cinderfox", "Cinderfox Colours", "robes", "guild", "common", 5_000, "Coral and teal. For the quick and the bright."),
  item("guild-mossbear", "Mossbear Colours", "robes", "guild", "common", 5_000, "Lime and plum. For the steady and the splendid."),
  item("guild-moonhare", "Moonhare Colours", "robes", "guild", "common", 5_000, "Lilac and cream. For dreamers with excellent timing."),
  item("guild-stormwhale", "Stormwhale Colours", "robes", "guild", "common", 5_000, "Turquoise and tangerine. For those who make waves."),
];

export const ITEM_BY_ID: ReadonlyMap<string, Item> = new Map(ITEMS.map((i) => [i.id, i]));
export const itemsIn = (shop: ShopId) => ITEMS.filter((i) => i.shop === shop);
export const RARITY = {
  common: { label: "Common", color: "#8fe3c0" },
  rare: { label: "Rare", color: "#7cc4ff" },
  legendary: { label: "Legendary", color: "#ffc53d" },
} as const;
export const GUILD_COLORS: Record<string, [string, string]> = {
  "guild-cinderfox": ["#ff7a66", "#1fa6a0"],
  "guild-mossbear": ["#a8dd4a", "#7a3f92"],
  "guild-moonhare": ["#c3a6ff", "#fff1d6"],
  "guild-stormwhale": ["#2cc7d6", "#ff9340"],
};
