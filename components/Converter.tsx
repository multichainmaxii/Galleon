"use client";

import { useEffect, useMemo, useState } from "react";
import { purseFromGbp } from "@/lib/currency";
import type { Rates } from "@/lib/rates";
import { onStage, Stage, tell } from "./Stage";

type Unit = "SOL" | "USD" | "GBP";
const UNITS: Unit[] = ["SOL", "USD", "GBP"];

/** The Exchange: type a sum, pull the lever, and the machine pays it out in Galleons, Sickles and Knuts. */
export function Converter({ rates }: { rates: Rates }) {
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<Unit>("SOL");
  const [pulls, setPulls] = useState(0);

  const number = Number(amount.replace(/,/g, ""));
  const valid = amount.trim() !== "" && Number.isFinite(number) && number >= 0;
  const gbp = !valid ? 0 : unit === "SOL" ? number * rates.solGbp : unit === "USD" ? number * rates.gbpPerUsd : number;
  const purse = purseFromGbp(gbp);

  // What the machine physically pays out: Sickles and Knuts to the coin, Galleons as a pile that grows with the sum.
  const payout = useMemo(() => {
    const gold = purse.galleons <= 0 ? 0 : Math.min(18, Math.max(1, Math.round(Math.log10(purse.galleons + 1) * 4.5)));
    return { gold, silver: purse.sickles, bronze: purse.knuts, reads: [Math.min(1, Math.log10(purse.galleons + 1) / 6), purse.sickles / 16, purse.knuts / 28] };
  }, [purse.galleons, purse.sickles, purse.knuts]);

  useEffect(() => tell("machine", "amount", payout), [payout]);
  useEffect(() => onStage("machine", (name) => name === "pull" && setPulls((n) => n + 1)), []);

  return (
    <div className="exchange">
      <Stage id="machine" scene="machine" className="machine" label="A goblin coin-counting machine with a big lever" />
      <div className="exchange-desk">
        <div className="convert-row">
          <label className="visually-hidden" htmlFor="convert-amount">
            Amount
          </label>
          <input id="convert-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} aria-invalid={!valid} />
          <div className="units" role="group" aria-label="Currency">
            {UNITS.map((u) => (
              <button key={u} type="button" className={u === unit ? "on" : undefined} aria-pressed={u === unit} onClick={() => setUnit(u)}>
                {u}
              </button>
            ))}
          </div>
        </div>
        <dl className="gsk convert-out" aria-live="polite" key={pulls} data-pulled={pulls > 0 || undefined}>
          <div className="coin-tile gold">
            <dt>Galleons</dt>
            <dd>{purse.galleons.toLocaleString("en-GB")}</dd>
          </div>
          <div className="coin-tile silver">
            <dt>Sickles</dt>
            <dd>{purse.sickles}</dd>
          </div>
          <div className="coin-tile bronze">
            <dt>Knuts</dt>
            <dd>{purse.knuts}</dd>
          </div>
        </dl>
        <button type="button" className="button big lever" onClick={() => tell("machine", "pull")} disabled={!valid}>
          Pull the lever
        </button>
        <p className="convert-foot">
          {valid ? <>About £{gbp.toLocaleString("en-GB", { maximumFractionDigits: 2 })} in Muggle money.</> : <>The goblin requires a number.</>}
        </p>
      </div>
    </div>
  );
}
