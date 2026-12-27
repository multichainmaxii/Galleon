"use client";

import { useState } from "react";
import { purseFromGbp } from "@/lib/currency";
import type { Rates } from "@/lib/rates";

type Unit = "SOL" | "USD" | "GBP";

export function Converter({ rates }: { rates: Rates }) {
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<Unit>("SOL");

  const number = Number(amount.replace(/,/g, ""));
  const valid = amount.trim() !== "" && Number.isFinite(number) && number >= 0;
  const gbp = !valid ? 0 : unit === "SOL" ? number * rates.solGbp : unit === "USD" ? number * rates.gbpPerUsd : number;
  const purse = purseFromGbp(gbp);

  return (
    <div>
      <div className="convert-row">
        <label className="visually-hidden" htmlFor="convert-amount">
          Amount
        </label>
        <input id="convert-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} aria-invalid={!valid} />
        <label className="visually-hidden" htmlFor="convert-unit">
          Currency
        </label>
        <select id="convert-unit" value={unit} onChange={(event) => setUnit(event.target.value as Unit)}>
          <option>SOL</option>
          <option>USD</option>
          <option>GBP</option>
        </select>
      </div>
      <dl className="gsk convert-out" aria-live="polite">
        <div className="major">
          <dt>Galleons</dt>
          <dd className="gold-text">{purse.galleons.toLocaleString("en-GB")}</dd>
        </div>
        <div className="minor">
          <dt>Sickles</dt>
          <dd>{purse.sickles}</dd>
        </div>
        <div className="minor">
          <dt>Knuts</dt>
          <dd>{purse.knuts}</dd>
        </div>
      </dl>
      <p className="convert-foot">
        {valid ? <>About £{gbp.toLocaleString("en-GB", { maximumFractionDigits: 2 })} in ordinary money.</> : <>The clerk requires a number.</>}
      </p>
    </div>
  );
}
