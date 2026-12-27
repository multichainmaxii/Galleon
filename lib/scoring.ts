/**
 * The assay itself: a pure function from what was observed on chain
 * to a list of tests, a tally of risk marks and a verdict.
 */

export type Holder = {
  account: string;
  owner?: string;
  /** Share of total supply, 0–100. */
  percent: number;
  /** Held by a programme (pool, bonding curve, locker), not a person. */
  programme: boolean;
  label?: string;
};

export type Enchantment =
  | { kind: "permanent-delegate"; authority: string }
  | { kind: "transfer-fee"; bps: number; authority?: string }
  | { kind: "transfer-hook"; authority: string }
  | { kind: "frozen-by-default" }
  | { kind: "non-transferable" }
  | { kind: "pausable"; authority: string };

export type AssayFacts = {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  token2022: boolean;
  enchantments: Enchantment[];
  metadataMutable?: boolean;
  holders?: Holder[];
  hasMarket: boolean;
  liquidityUsd?: number;
  marketCapUsd?: number;
  firstListedAt?: number;
  lpLockedPct?: number;
  now: number;
};

export type Mark = "sound" | "caution" | "fault" | "noted" | "unknown";

export type Test = {
  id: "mint" | "freeze" | "enchantments" | "stamp" | "hoard" | "float" | "lock" | "age";
  title: string;
  /** What was asked. */
  question: string;
  mark: Mark;
  /** The short finding, e.g. "Revoked". */
  finding: string;
  /** One plain sentence on what it means. */
  meaning: string;
  /** Risk marks this test contributed. */
  marks: number;
};

export type Verdict = "goblin-minted" | "tarnished" | "leprechaun-gold";

export type Scored = {
  tests: Test[];
  /** 0–100; higher is worse. */
  score: number;
  verdict: Verdict;
  /** Tests that could not be run. */
  untested: number;
};

const DAY = 86_400_000;
const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}bn` : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}m` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}k` : `$${n.toFixed(0)}`;
const pct = (n: number) => (n === 0 ? "0%" : n < 0.1 ? "under 0.1%" : `${n >= 10 ? n.toFixed(0) : n.toFixed(1)}%`);
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function scoreAssay(f: AssayFacts): Scored {
  const tests: Test[] = [];
  const ageDays = f.firstListedAt ? (f.now - f.firstListedAt) / DAY : undefined;
  // Long-established coin with a deep market: an issuer keeping its keys is a
  // known arrangement rather than a trap, so those tests weigh less.
  const seasoned = (ageDays ?? 0) > 365 && (f.liquidityUsd ?? 0) > 1_000_000;
  const authorityWeight = seasoned ? 0.4 : 1;

  // I. The Mint
  tests.push(
    f.mintAuthority
      ? {
          id: "mint",
          title: "The Mint",
          question: "Can more of this coin be struck?",
          mark: "fault",
          finding: `Open — held by ${short(f.mintAuthority)}`,
          meaning: seasoned
            ? "The issuer can strike new coin at will. Usual for an issued currency; fatal in a meme."
            : "Whoever holds this key can strike new coin at will and sell it into your hands.",
          marks: Math.round(30 * authorityWeight),
        }
      : {
          id: "mint",
          title: "The Mint",
          question: "Can more of this coin be struck?",
          mark: "sound",
          finding: "Sealed",
          meaning: "The dies are broken. No more of this coin can ever be struck.",
          marks: 0,
        },
  );

  // II. The Freeze
  tests.push(
    f.freezeAuthority
      ? {
          id: "freeze",
          title: "The Freeze",
          question: "Can your coins be frozen where they lie?",
          mark: "fault",
          finding: `Open — held by ${short(f.freezeAuthority)}`,
          meaning: "Whoever holds this key can freeze any holder's coins, leaving them unable to sell.",
          marks: Math.round(25 * authorityWeight),
        }
      : {
          id: "freeze",
          title: "The Freeze",
          question: "Can your coins be frozen where they lie?",
          mark: "sound",
          finding: "Sealed",
          meaning: "Nobody can freeze this coin in your purse.",
          marks: 0,
        },
  );

  // III. Enchantments
  {
    const findings: string[] = [];
    let marks = 0;
    let mark: Mark = "sound";
    const raise = (to: Mark) => {
      if (to === "fault" || (to === "caution" && mark !== "fault")) mark = to;
    };
    for (const e of f.enchantments) {
      switch (e.kind) {
        case "permanent-delegate":
          findings.push(`a permanent delegate (${short(e.authority)}) who may move or burn any holder's coins`);
          marks += 40;
          raise("fault");
          break;
        case "transfer-fee":
          if (e.bps > 500) {
            findings.push(`a ${pct(e.bps / 100)} levy on every transfer`);
            marks += 20;
            raise("fault");
          } else if (e.bps > 0) {
            findings.push(`a ${pct(e.bps / 100)} levy on every transfer`);
            marks += 8;
            raise("caution");
          } else {
            findings.push("a transfer levy, presently nil, that its keeper may raise");
            marks += 5;
            raise("caution");
          }
          break;
        case "transfer-hook":
          findings.push(`a hook (${short(e.authority)}) that runs its own code on every transfer`);
          marks += 12;
          raise("caution");
          break;
        case "frozen-by-default":
          findings.push("new accounts begin frozen until the issuer thaws them");
          marks += 20;
          raise("fault");
          break;
        case "non-transferable":
          findings.push("it cannot be transferred at all");
          marks += 20;
          raise("fault");
          break;
        case "pausable":
          findings.push(`all transfers may be paused by ${short(e.authority)}`);
          marks += 12;
          raise("caution");
          break;
      }
    }
    tests.push({
      id: "enchantments",
      title: "Enchantments",
      question: "Is anything worked into the coin itself?",
      mark,
      finding: findings.length ? `${findings.length} found` : "None",
      meaning: findings.length
        ? `The coin carries ${findings.join("; ")}.`
        : f.token2022
          ? "A newer-pattern coin, but nothing hazardous has been worked into it."
          : "Plain coin of the standard pattern. It does what coin does and nothing else.",
      marks,
    });
  }

  // IV. The Stamp
  tests.push(
    f.metadataMutable === undefined
      ? {
          id: "stamp",
          title: "The Stamp",
          question: "Can the name and face be changed?",
          mark: "unknown",
          finding: "Not found",
          meaning: "No description is registered for this coin, so there was nothing to test.",
          marks: 0,
        }
      : f.metadataMutable
        ? {
            id: "stamp",
            title: "The Stamp",
            question: "Can the name and face be changed?",
            mark: "caution",
            finding: "Changeable",
            meaning: "The issuer can still rename the coin or swap its picture. Common, and seldom the whole story.",
            marks: 5,
          }
        : {
            id: "stamp",
            title: "The Stamp",
            question: "Can the name and face be changed?",
            mark: "sound",
            finding: "Fixed",
            meaning: "Name and face are fixed for good.",
            marks: 0,
          },
  );

  // V. The Hoard
  if (!f.holders) {
    tests.push({
      id: "hoard",
      title: "The Hoard",
      question: "Do a few purses hold most of it?",
      mark: "unknown",
      finding: "Not assessed",
      meaning: "The register of holders could not be read just now.",
      marks: 0,
    });
  } else {
    const people = f.holders.filter((h) => !h.programme).sort((a, b) => b.percent - a.percent);
    const topTen = people.slice(0, 10).reduce((sum, h) => sum + h.percent, 0);
    const largest = people[0]?.percent ?? 0;
    let marks = topTen > 50 ? 25 : topTen > 25 ? 12 : 0;
    if (largest > 20) marks += 10;
    tests.push({
      id: "hoard",
      title: "The Hoard",
      question: "Do a few purses hold most of it?",
      mark: topTen > 50 || largest > 20 ? "fault" : topTen > 25 ? "caution" : "sound",
      finding: `Ten largest hold ${pct(topTen)}`,
      meaning:
        topTen > 50
          ? `Ten purses hold more than half the supply; the largest alone has ${pct(largest)}. They set the price when they choose to leave.`
          : largest > 20
            ? `One purse holds ${pct(largest)} of everything. Its owner sets the price on the day they sell.`
            : topTen > 25
              ? "A handful of purses hold a meaningful share. Not damning, but worth knowing who they are."
              : "Ownership is well spread. Pools and lockers are left out of this count.",
      marks,
    });
  }

  // VI. The Float
  if (!f.hasMarket) {
    tests.push({
      id: "float",
      title: "The Float",
      question: "Is there a market deep enough to sell into?",
      mark: "fault",
      finding: "No market found",
      meaning: "No exchange pool was found for this coin. Whatever it says on its face, it cannot presently be sold.",
      marks: 20,
    });
  } else {
    const liquidity = f.liquidityUsd ?? 0;
    const ratio = f.marketCapUsd && f.marketCapUsd > 0 ? (liquidity / f.marketCapUsd) * 100 : undefined;
    const depth = ratio === undefined ? "" : ` That is ${pct(ratio)} of its stated worth.`;
    tests.push({
      id: "float",
      title: "The Float",
      question: "Is there a market deep enough to sell into?",
      mark: liquidity < 5_000 ? "fault" : liquidity < 50_000 ? "caution" : "sound",
      finding: `${usd(liquidity)} in the pools`,
      meaning:
        liquidity < 5_000
          ? `Almost nothing stands behind the price. A modest sale would empty the pool.${depth}`
          : liquidity < 50_000
            ? `A thin market. Small sums can leave; large ones will move the price against you.${depth}`
            : `There is a real market to sell into.${depth}`,
      marks: liquidity < 5_000 ? 25 : liquidity < 50_000 ? 12 : 0,
    });
  }

  // VII. The Lock
  if (f.lpLockedPct === undefined || !f.hasMarket) {
    tests.push({
      id: "lock",
      title: "The Lock",
      question: "Can the pool's backing be withdrawn?",
      mark: "unknown",
      finding: "Not assessed",
      meaning: f.hasMarket ? "No lock record was available for this coin's pools." : "There is no pool to lock.",
      marks: 0,
    });
  } else {
    const locked = Math.max(0, Math.min(100, f.lpLockedPct));
    // Concentrated-liquidity pools have no lock to speak of. Where a market is
    // very deep, or has stood for months without being pulled, an unlocked
    // pool is recorded rather than counted against the coin.
    const liquidity = f.liquidityUsd ?? 0;
    const deep = liquidity >= 1_000_000 || ((ageDays ?? 0) > 180 && liquidity >= 100_000);
    tests.push({
      id: "lock",
      title: "The Lock",
      question: "Can the pool's backing be withdrawn?",
      mark: locked >= 90 ? "sound" : deep ? "noted" : locked >= 50 ? "caution" : "fault",
      finding: locked === 0 ? "None locked or burned" : `${pct(locked)} locked or burned`,
      meaning:
        locked >= 90
          ? "The pool's backing is locked away or burned. It cannot simply be carried off."
          : deep
            ? "Much of the backing is free to leave, as is usual in a deep or long-standing market supplied by many hands."
            : locked >= 50
              ? "Part of the backing is free to leave whenever its owner pleases."
              : "Most of the backing can be withdrawn at will. This is how the floor disappears overnight.",
      marks: locked >= 90 || deep ? 0 : locked >= 50 ? 8 : 15,
    });
  }

  // VIII. The Age
  if (ageDays === undefined) {
    tests.push({
      id: "age",
      title: "The Age",
      question: "How long has it circulated?",
      mark: "unknown",
      finding: "Not assessed",
      meaning: "No first trading date is on record.",
      marks: 0,
    });
  } else {
    const age =
      ageDays < 1
        ? `${Math.max(1, Math.round(ageDays * 24))} hours`
        : ageDays < 60
          ? `${Math.round(ageDays)} days`
          : ageDays < 730
            ? `${Math.round(ageDays / 30)} months`
            : `${Math.floor(ageDays / 365)} years`;
    tests.push({
      id: "age",
      title: "The Age",
      question: "How long has it circulated?",
      mark: ageDays < 7 ? "caution" : "sound",
      finding: `${age} in circulation`,
      meaning:
        ageDays < 1
          ? "Struck within the day. Most coin that vanishes does so in its first hours."
          : ageDays < 7
            ? "Less than a week old. Too young to have proved anything."
            : "It has outlasted the stretch in which most false coin vanishes. Age is not virtue, but it is evidence.",
      marks: ageDays < 1 ? 15 : ageDays < 7 ? 8 : 0,
    });
  }

  const score = Math.min(100, tests.reduce((sum, t) => sum + t.marks, 0));
  const verdict: Verdict = score >= 50 ? "leprechaun-gold" : score >= 20 ? "tarnished" : "goblin-minted";
  return { tests, score, verdict, untested: tests.filter((t) => t.mark === "unknown").length };
}

export const VERDICTS: Record<Verdict, { stamp: string; line: string; detail: string }> = {
  "goblin-minted": {
    stamp: "Goblin-Minted",
    line: "Sound coin, so far as the scales can tell.",
    detail: "Nothing in the coin's construction gives its makers a way to rob you. What the market does with it is another matter.",
  },
  tarnished: {
    stamp: "Tarnished",
    line: "Real metal, with marks against it.",
    detail: "The assayer found things a careful customer would want explained before parting with gold.",
  },
  "leprechaun-gold": {
    stamp: "Leprechaun Gold",
    line: "Bears the marks of coin that is gone by morning.",
    detail: "The construction leaves its makers able to dilute, freeze or abandon it. Coin built this way has a habit of vanishing.",
  },
};
