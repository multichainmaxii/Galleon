# Galleon — The Goblin Bank of Solana

A counting house and an assay office for Solana.

- **The Counting House** (`/vault/<wallet>`) reads any wallet and draws up a statement of account in Galleons, Sickles and Knuts.
- **The Assay Office** (`/assay/<mint>`) puts any token to eight tests and stamps it *goblin-minted*, *tarnished* or *leprechaun gold*.

Both work from a public address alone. The search box on the home page takes either kind of address and `/go/<address>` sends it to the right counter. Both result pages produce a share card at `…/card` that is also used as the link preview.

## The look

Bright, bubbly and loud: a purple wizard sky, emerald and mint, warm gold and cream, in chunky outlined shapes. Spicy Rice is the display face, Nunito the reading face and DM Mono sets the contract address.

Every picture on the site is drawn in code. There are no image, video or model files.

- **The scenes** are real-time three.js (`components/three/`): the banking hall on the home page, the green-flame whoosh between pages, the Counting House (a purse pouring onto a scale, with the Sorting Hat), the Assay Office (a potions lab with a cauldron, eight bottles and a stamp) and the Exchange (a coin-counting machine with a lever).
- **The cast** (goblin banker, dragon, owls, hat) are built from primitives and rigged as joint hierarchies, then animated procedurally with springs and squash-and-stretch.
- **Coins** are rigid discs with their own small physics (`coins.ts`); sparks, smoke and confetti are particle systems (`particles.ts`).
- **One renderer** serves the whole site (`engine.ts`). Its canvas moves into whichever scene is most in view, and a scene that loses it keeps a snapshot of its last frame. Quality steps down on phones (pixel ratio, shadows, particle and coin counts) and resolution drops before frame rate does.
- **Loading**: no 3D code is in the first load. The engine and each scene are fetched after the page has painted.
- **Reduced motion**: each scene draws one finished frame and holds still, there is no whoosh, and the figures arrive final. Without WebGL the page shows a coin in place of each scene and everything else works.
- **Sound** is synthesised with Web Audio (`lib/sound.ts`), off until the visitor turns it on.
- **The headline banner** lists the last wallets and tokens checked. It is held in server memory (`lib/recent.ts`), so each instance has its own short list and forgets it on restart.
- **Share cards and icons** are drawn on the server with `next/og` (`lib/card.tsx`).

## Running it

```bash
npm install
cp .env.example .env.local   # then set SOLANA_RPC_URL
npm run dev                  # http://localhost:3000
npm test                     # unit tests for the currency, addresses and scoring
npm run typecheck
```

### Configuration

| Variable | Purpose |
| --- | --- |
| `SOLANA_RPC_URL` | Solana RPC endpoint, used server-side only. Defaults to the public endpoint, which rate-limits the holder lookup and often refuses requests from cloud hosts. Use a keyed endpoint in production. |
| `ORBIO_API_KEY` | Optional [Orbio](https://www.orbio.so) key, server-side only. With it the bank reads Solana through Orbio (including the largest-holders lookup the public endpoint refuses) and the head teller writes a remark on each result. Without it the site falls back to the RPC endpoint, RugCheck and stock remarks. |
| `ORBIO_MODEL` | The model that writes the teller's remark. Defaults to `anthropic/claude-sonnet-5.6`. |
| `NEXT_PUBLIC_SITE_URL` | Public address of the site, so share-card links resolve. On Vercel the production domain is used if this is unset. |
| `NEXT_PUBLIC_X_URL`, `NEXT_PUBLIC_TELEGRAM_URL` | Optional community links, shown in the footer when set. |

## How the money works

17 Sickles to the Galleon, 29 Knuts to the Sickle, 493 Knuts to the Galleon, and the Galleon pegged at £5 (`lib/currency.ts`). A wallet is valued in dollars, converted to sterling at the day's rate and then to Knuts.

A token is only counted if it has a pool with at least $1,000 behind it. Where the pool holds under $250,000, a holding counts for no more than the pool could pay, so airdropped tokens with a grand quoted price and no real market do not inflate the total (`lib/vault.ts`).

## How the assay works

`lib/scoring.ts` is a pure function from observed facts to tests, risk marks (0–100) and a verdict: under 20 is goblin-minted, 20–49 tarnished, 50 and over leprechaun gold.

| Test | Asks | Source |
| --- | --- | --- |
| The Mint | Can more be struck? | Mint account, on chain |
| The Freeze | Can holders be frozen? | Mint account, on chain |
| Enchantments | Token-2022 extensions: permanent delegate, transfer fee, hook, pause | Mint account, on chain |
| The Stamp | Is the metadata mutable? | Metaplex or Token-2022 metadata, on chain |
| The Hoard | Share held by the ten largest wallets, pools and lockers excluded | RPC, falling back to RugCheck |
| The Float | Liquidity across pools | DexScreener |
| The Lock | Share of pool liquidity locked or burned | RugCheck |
| The Age | Time since the first pool | DexScreener |

Authority tests weigh less for coin that has traded for over a year with more than $1m in its pools, so issued stablecoins read as *tarnished* rather than *leprechaun gold*. A test that cannot be run is shown as untested and the certificate says it is incomplete.

## The teller

The head teller's remark is written by a language model from figures the bank has already worked out. It never decides a verdict. Token symbols are stripped to a short plain word before they reach the model, and an answer that is long, carries a link or reads like advice is thrown away in favour of a stock line.


## Layout

```
app/            pages, share-card routes, stylesheet
components/     page pieces: search box, exchange, the two result shows, top bar, badges
components/three/  the 3D engine, the cast and the five scenes
lib/            currency, addresses, RPC, Orbio, market data, vault, assay, scoring, the teller, sound, recent checks
assets/         fonts for the share cards and icons (SIL Open Font License)
```

## Disclaimer

An independent project, not affiliated with or endorsed by any book, film, studio or bank. Nothing it reports is financial advice.
