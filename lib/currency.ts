/** The three denominations and the arithmetic between them. */

export const KNUTS_PER_SICKLE = 29;
export const SICKLES_PER_GALLEON = 17;
export const KNUTS_PER_GALLEON = KNUTS_PER_SICKLE * SICKLES_PER_GALLEON; // 493

/** The traditional peg: five pounds sterling to the Galleon. */
export const GBP_PER_GALLEON = 5;

export type Purse = {
  galleons: number;
  sickles: number;
  knuts: number;
  /** The whole sum expressed in the smallest coin. */
  totalKnuts: number;
};

export function purseFromKnuts(totalKnuts: number): Purse {
  const total = Number.isFinite(totalKnuts) ? Math.max(0, Math.round(totalKnuts)) : 0;
  const galleons = Math.floor(total / KNUTS_PER_GALLEON);
  const rest = total - galleons * KNUTS_PER_GALLEON;
  return {
    galleons,
    sickles: Math.floor(rest / KNUTS_PER_SICKLE),
    knuts: rest % KNUTS_PER_SICKLE,
    totalKnuts: total,
  };
}

export function knutsFromGbp(gbp: number): number {
  if (!Number.isFinite(gbp) || gbp <= 0) return 0;
  return Math.round((gbp / GBP_PER_GALLEON) * KNUTS_PER_GALLEON);
}

export function purseFromGbp(gbp: number): Purse {
  return purseFromKnuts(knutsFromGbp(gbp));
}

export function gbpFromKnuts(knuts: number): number {
  return (knuts / KNUTS_PER_GALLEON) * GBP_PER_GALLEON;
}

export type Standing = {
  title: string;
  note: string;
  /** Galleons needed to hold this standing. */
  from: number;
  /** The standing above, if there is one. */
  next?: { title: string; from: number };
};

/** The ladder of standings at the bank, lowest first. */
export const STANDINGS: { title: string; note: string; from: number }[] = [
  { title: "Empty Purse", from: 0, note: "A fresh vault, swept and waiting. Every fortune starts with a single Galleon." },
  { title: "Counter Customer", from: 1, note: "Known at the front desk. The goblins nod when you walk in." },
  { title: "Passbook Holder", from: 100, note: "An account in fine order, and a quill kept sharp for it." },
  { title: "Strongbox Holder", from: 1_000, note: "A door of your own, and a key to match." },
  { title: "Deep Vault", from: 10_000, note: "A long ride down. The clerks know the name." },
  { title: "Dragon-Guarded", from: 100_000, note: "Kept on the lowest level, behind something with teeth." },
];

/** A customer's standing at the bank, by Galleons held. */
export function standingFor(galleons: number): Standing {
  let index = 0;
  for (let i = 0; i < STANDINGS.length; i++) if (galleons >= STANDINGS[i].from) index = i;
  const next = STANDINGS[index + 1];
  return { ...STANDINGS[index], next: next && { title: next.title, from: next.from } };
}

/** e.g. "1,204 Galleons, 11 Sickles and 3 Knuts" */
export function purseInWords(p: Purse): string {
  const part = (n: number, one: string, many: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
  return `${part(p.galleons, "Galleon", "Galleons")}, ${part(p.sickles, "Sickle", "Sickles")} and ${part(p.knuts, "Knut", "Knuts")}`;
}
