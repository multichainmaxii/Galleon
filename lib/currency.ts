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

export type Standing = { title: string; note: string };

/** A customer's standing at the bank, by Galleons held. */
export function standingFor(galleons: number): Standing {
  if (galleons >= 100_000) return { title: "Dragon-Guarded", note: "Kept on the lowest level, behind something with teeth." };
  if (galleons >= 10_000) return { title: "Deep Vault", note: "A long cart ride down. The clerks know the name." };
  if (galleons >= 1_000) return { title: "Strongbox Holder", note: "A door of one's own, and a key to match." };
  if (galleons >= 100) return { title: "Passbook Holder", note: "An account in good order." };
  if (galleons >= 1) return { title: "Counter Customer", note: "Served at the front desk, between larger matters." };
  return { title: "Empty Purse", note: "The goblins have counted twice. It did not take long." };
}

/** e.g. "1,204 Galleons, 11 Sickles and 3 Knuts" */
export function purseInWords(p: Purse): string {
  const part = (n: number, one: string, many: string) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;
  return `${part(p.galleons, "Galleon", "Galleons")}, ${part(p.sickles, "Sickle", "Sickles")} and ${part(p.knuts, "Knut", "Knuts")}`;
}
