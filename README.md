# Emberwick Row

[galleon.bond](https://galleon.bond) is a crooked, lantern-lit wizard street you can walk through in the browser. Visitors build a wizard, step into six shops and burn $GALLEON for wands, pets and clothes that show on the wizard in 3D.

Everything you see and hear is made in code: the street, the shopkeepers, the wizards, the trading cards and the sounds. No art was downloaded: the pictures in `public/` and `assets/card` are photographs of our own 3D models and textures worked out in code, made by the scripts in `scripts/`. There are no model or audio files. The street, its shops, their names, the creatures and the guilds are our own designs.

**It starts in demo mode.** The gold is pretend, nothing is signed and no wallet is needed.

## Running it

Needs Node 20.9 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev         # http://localhost:3000
npm test            # purchase, stock, owl and stats rules
npm run typecheck
npm run build && npm start
```

### Settings

| Variable | What it does |
| --- | --- |
| `SOLANA_RPC_URL` | Solana RPC endpoint, used only on the server. The public endpoint works but is rate-limited, so use your own before going live. |
| `NEXT_PUBLIC_SITE_URL` | Public address of the site, used in share links and previews. On Vercel the production domain is used if this is unset. |
| `NEXT_PUBLIC_LIVE_BURNS` | Demo mode unless this is exactly `true`. When it is, purchases burn real $GALLEON. |
| `NEXT_PUBLIC_LIVE_OWLS` | With live burns on, `true` also sends owls as public on-chain notes. Otherwise owls stay on the sender's device. |

The `NEXT_PUBLIC_` values are fixed when the site is built, so build again after changing one.

## Demo and live

| | Demo (default) | Live |
| --- | --- | --- |
| Coins | 5,000,000 pretend coins, kept in this browser | The visitor's own $GALLEON |
| Buying | Recorded on this device only | One burn, signed by the visitor's own wallet |
| What you own | This browser's storage | Read from the chain |
| Trading cards | Show the outfit in the link, stamped DEMO WIZARD | Show only what the wallet has earned by burning |
| Owls | Stay on this device | Stay on this device, or public notes if `NEXT_PUBLIC_LIVE_OWLS` is on |

The site never holds a key and never sends a transaction by itself. In live mode it builds one, and the visitor's wallet shows it, signs it and sends it.

## How a burn works

`lib/burn.ts` builds a transaction with two instructions:

1. **BurnChecked** on the Token-2022 program, for the exact price, from the buyer's main $GALLEON account. The coins are destroyed. They do not go to anybody.
2. **A memo**, `galleon:buy:<item id>:<look>`, that says what the burn was for. The look is six characters and is optional.

### Markers

Two extra read-only addresses ride along on the burn: one for the whole street and one for the item. They are derived from the Memo program, have no private key and hold nothing. They are labels, so the site can ask the chain for "every burn on the Row" or "every First Light" without a database.

### Inventory

The chain is the only record. `lib/ledger.ts` reads the history of the buyer's $GALLEON account and counts a transaction only if all of this is true:

- it succeeded, and the wallet signed it;
- it has exactly one purchase memo and exactly one $GALLEON burn, both made directly and not from inside another program;
- the burn came from that wallet's own account and carries the street and item markers;
- it burned at least the price at that time (see "Changing a price").

Trading cards and the crowd on the street use the same check, so changing a link cannot dress a real wallet in something it does not own. If the chain cannot be read, a card shows no items and says so.

**Changing a price:** add the old price to `PRICE_HISTORY` in `lib/ledger.ts` with `until` set to the moment the release goes live plus 600 seconds. Then:

- before those last 600 seconds, a burn must pay the old price;
- during them (`GRACE`), the lower of the old and new price is enough, whether the price went up or down;
- from `until` on, a burn must pay the new price.

If the release went live at another time than planned, correct `until`; purchases are worked out from the chain each time, so nothing is lost for good. A page left open across the change is stopped before the wallet opens and asked to reload, because `/api/prepare` refuses any price but today's.

**Never rename or reuse an item id**, and only ever add new items to the end of `ITEMS`: ids live on the chain and share links use the order.

### Before the wallet opens

The shop opens the wallet only after a fresh reading of the chain (`/api/inventory/<wallet>?fresh=1`) has succeeded, is complete and does not show the item. If that cannot be had, it says so and burns nothing. It then writes a note of the payment in the browser's storage, where a reload or another tab will find it. If the storage is full or blocked, the wallet stays shut and the shop says why. The note is cleared only when the wallet says that the user refused, the fee was missing or the chain has answered. "Cancelled" or "closed" alone is not a refusal, because wallets also say that when the connection drops after paying; the buyer is then asked to wait a few minutes. Another device or browser cannot see that note.

### Nodes that lag or forget

An RPC address often has several nodes behind it. One may be a few seconds behind, another may have thrown old history away, and both can answer with a short or empty list instead of an error. So a short list is never taken as the end:

- each page has to show the last transaction of the page before it, and new history has to reach the newest transaction already known;
- the first full reading of an address ends only when one more request brings nothing further;
- every request names the newest slot seen for that address (`minContextSlot`), so a node that is behind says so and is asked again;
- a purchase seen once is kept, and the answer stays incomplete, until a list shows it again or the chain is well past the time it could still land.

An unproven end is never saved. What is left: if every node asked has lost the same old history, or a new server's first readings all reach nodes that are behind, the site cannot tell. Use an RPC provider that keeps full history.

### Junk on the markers

Marker and token account addresses are public, so anybody can mention them in thousands of worthless transactions. The site reads such a history once, a stretch at a time, and each reading goes on where the last one stopped. Only entries with a matching memo are kept. The finalized part is held in memory and saved in Next's data cache, which is free, so a new server normally reads only what is new.

What this does not solve:

- One reading covers up to 10,000 transactions per address. While somebody adds junk faster than that is read, new purchases of a limited piece wait for an answer, and a wallet whose own account is flooded cannot buy. Pieces already known to be earned stay earned, and nothing is burned while the shop is unsure.
- Junk that copies our memo has to be fetched and checked one by one, which is slower. The street and the owl post check up to 200 such entries at a time, about every 20 seconds while somebody is visiting, and go on below them at the next look. A pile of fakes therefore delays a new purchase on the street but does not hide it for good, unless fakes keep arriving faster than they are checked. What a wallet owns does not depend on this.
- The data cache can be emptied at any time, and at most 10,000 matching entries per address are saved. What is missing is read from the chain again.

### Limited stock

For a numbered item, only the first valid burns up to the limit earn a piece, in chain order. The stock is counted afresh just before the wallet opens. If a purchase is newer than the count, the count is made again, and a wallet's things are marked incomplete until it is settled.

Nothing on the chain can refuse a burn because a shelf is empty. If two people sign for the last piece within moments of each other, both burns go through and the later one earns nothing. That buyer is told plainly, but the coins cannot be returned.

## Heavy traffic

Calls to Solana wait in a short line with places kept for `/api/prepare` and `/api/confirm`, and a few more for the ownership check before a purchase (`?fresh=1`). Within each lane, addresses take turns and one address can only have a call or two running (`SHARE` in `lib/rpc.ts`). When a line is full, the address with the most waiting loses its newest place to somebody with fewer; that request gets a 503. In live mode those routes, inventories and cards also count visits per address and answer 429 past a limit (`VISITS`).

So a few addresses cannot stop others from buying. Many addresses still can while the node is slow, because anybody may ask for the ownership check.

These limits are a courtesy, not a defence. They live in one server's memory, start again with every new server, and trust the address the host reports, which holds on Vercel but not behind just any proxy. **The real protection is a rate limit rule in the Vercel Firewall** on `/api/*` and `/wizard/*`, and the ownership check needs it as much as the rest. Add one before going live.

## Price list

From `lib/items.ts`. Prices are whole $GALLEON.

| Item | Kind | Rarity | $GALLEON | Made |
| --- | --- | --- | ---: | ---: |
| Bramble Twist | Wand | common | 10,000 | no limit |
| Toffee Swirl | Wand | common | 15,000 | no limit |
| Tidebell | Wand | rare | 75,000 | no limit |
| Stormfork | Wand | rare | 120,000 | no limit |
| Emberheart | Wand | legendary | 750,000 | no limit |
| The First Light | Wand | legendary | 2,500,000 | 25 |
| Pudding the Owl | Pet | common | 25,000 | no limit |
| Soot the Cat | Pet | common | 25,000 | no limit |
| Sir Burble | Pet | common | 20,000 | no limit |
| Clinkling | Pet | rare | 200,000 | no limit |
| Cinderpip | Pet | legendary | 1,000,000 | no limit |
| The Moon Moth | Pet | legendary | 3,000,000 | 15 |
| Plum Duffle Robe | Robe | common | 15,000 | no limit |
| Tidesilk Robe | Robe | rare | 90,000 | no limit |
| Robe of Running Gold | Robe | legendary | 1,500,000 | 40 |
| Crumple Hat | Hat | common | 12,000 | no limit |
| Lantern Hat | Hat | rare | 80,000 | no limit |
| Comet Crown | Hat | legendary | 900,000 | no limit |
| Humbug Scarf | Scarf | common | 8,000 | no limit |
| Aurora Scarf | Scarf | rare | 60,000 | no limit |
| Cinderfox Colours | Guild colours | common | 5,000 | no limit |
| Mossbear Colours | Guild colours | common | 5,000 | no limit |
| Moonhare Colours | Guild colours | common | 5,000 | no limit |
| Stormwhale Colours | Guild colours | common | 5,000 | no limit |

### What is free

Walking the Row, building a wizard (body, skin, hair, face and starter robe), trying things on, reading The Evening Cinder, the charts, and making and sharing a trading card. In live mode a purchase also needs a little SOL for the network fee, and so does a public owl.

## Sharing a wizard

| Address | What it is |
| --- | --- |
| `/wizard/<wallet>?look=…&wear=…` | The page to share. X shows the card as a preview. |
| `/wizard/<wallet>/card?look=…&wear=…` | The card itself, a 1200 by 675 PNG. |

`look` is the six-character face code and `wear` is a dot-separated list of item numbers. `<wallet>` can also be `guest` or a demo wizard such as `demo-04`.

## The bank's posts

`/api/posts` tries X's free public page for [@GalleonBank](https://x.com/GalleonBank). X often refuses, so there are two fallbacks: the `POSTS` list in `lib/news.ts`, then one letter that only points to the X page. `POSTS` is empty until you add real posts; the comment above it shows how. Never put invented ones there.

## Where things are

| Path | What is in it |
| --- | --- |
| `app/` | Pages and API routes |
| `app/wizard/`, `components/card/` | Share page and trading cards: `picture.ts` lays the wizard together in the lane, `CardFace.tsx` sets the words |
| `assets/card/`, `scripts/bake-card.mjs` | The pieces of the card picture, photographed from our own 3D models, and the script that does it. Run it again after changing a model |
| `components/ui/` | The panels, buttons and wizard builder over the street |
| `public/`, `scripts/bake-*.mjs` | Glass, soot and enamel (`bake-ui`), the bank, owl and news pictures (`bake-rooms`), everything on sale (`bake-items`) and the wizard in layers (`bake-wizards`), and the scripts that bake them from our own code and models. Run the matching one again after changing a model |
| `components/StreetCanvas.tsx`, `three/engine.ts` | Loads and runs the 3D street, after the page is ready |
| `three/world`, `three/shops`, `three/halls` | The street, the three shops, and the owl post, newspaper and vault |
| `three/avatar`, `three/props`, `three/fx` | Wizards, wands and pets, green fire |
| `three/toy.ts`, `three/path.ts` | How scenery asks for a material, and where everything stands |
| `three/surface.ts`, `three/film.ts` | Stone, oak, iron and lamplight made in code; then fog, bloom, focus and the grade |
| `three/controls.ts`, `three/world/run.ts` | The camera, and the loop that runs the street and keeps it fast |
| `lib/items.ts`, `lib/look.ts` | The catalogue, and faces and outfits |
| `lib/burn.ts`, `lib/ledger.ts`, `lib/rpc.ts` | Building burns, checking them, and talking to Solana |
| `lib/client/` | Buying and owl post in the browser, demo and live |
| `lib/store.ts`, `lib/sound.ts`, `lib/news.ts` | Shared state, sounds (off until switched on), and stories |

## Running costs

The site calls no paid services. Prices come from DexScreener and GeckoTerminal, posts from X's public page and burns from Solana, all free to read within their limits. Hosting and a private RPC endpoint are the only things you may choose to pay for.

The lettering is Libre Caslon Condensed, Ysabeau Office and Spline Sans Mono, with Cormorant SC on the 3D signs, all under the SIL Open Font License. The copies used to draw cards are in `assets/fonts`, converted to TrueType, with their licences.
