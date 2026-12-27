"use client";

import { useState } from "react";
import { Purse } from "./Purse";
import { purseFromGbp, purseInWords } from "@/lib/currency";
import type { Rates } from "@/lib/rates";

type Unit = "SOL" | "USD" | "GBP";

export function ExchangeCounter({ rates }: { rates: Rates }) {
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<Unit>("SOL");

  const number = Number(amount.replace(/,/g, ""));
  const valid = Number.isFinite(number) && number >= 0;
  const gbp = !valid ? 0 : unit === "SOL" ? number * rates.solGbp : unit === "USD" ? number * rates.gbpPerUsd : number;
  const purse = purseFromGbp(gbp);

  return (
    <div className="exchange">
      <div className="field">
        <label className="visually-hidden" htmlFor="exchange-amount">
          Amount
        </label>
        <input
          id="exchange-amount"
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          aria-invalid={!valid}
        />
        <label className="visually-hidden" htmlFor="exchange-unit">
          Currency
        </label>
        <select id="exchange-unit" value={unit} onChange={(event) => setUnit(event.target.value as Unit)}>
          <option>SOL</option>
          <option>USD</option>
          <option>GBP</option>
        </select>
      </div>
      <div className="exchange-out" aria-live="polite">
        <Purse value={purse} />
      </div>
      <p className="exchange-foot">
        {valid ? (
          <>
            {purseInWords(purse)}, or about £{gbp.toLocaleString("en-GB", { maximumFractionDigits: 2 })} in ordinary
            money.
          </>
        ) : (
          <>The clerk requires a number.</>
        )}
      </p>
    </div>
  );
}
