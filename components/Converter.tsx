"use client";

import { useEffect, useRef, useState } from "react";
import { purseFromGbp } from "@/lib/currency";
import type { Rates } from "@/lib/rates";
import { clink, thud, tick } from "@/lib/sound";
import { reducedMotion } from "@/lib/stage";

type Unit = "SOL" | "USD" | "GBP";
const UNITS: { unit: Unit; sign: string; name: string }[] = [
  { unit: "SOL", sign: "◎", name: "Solana" },
  { unit: "USD", sign: "$", name: "US dollars" },
  { unit: "GBP", sign: "£", name: "Pounds sterling" },
];

/** How tall a column of gold stands for a sum: coin for coin up to ten, then a little more for each tenfold. */
const stack = (galleons: number) => (galleons <= 10 ? Math.max(0, galleons) : Math.min(22, Math.round(10 + 2.4 * Math.log10(galleons / 10))));

/**
 * The exchange, as a brass coin-counting machine: set the sum on the dial,
 * choose the money you are paying in, and pull the lever. The sums are the same
 * as they ever were; the machine only shows its working.
 */
export function Converter({ rates }: { rates: Rates }) {
  const [amount, setAmount] = useState("1");
  const [unit, setUnit] = useState<Unit>("SOL");
  const [count, setCount] = useState(0);
  const [pull, setPull] = useState(0);
  const lever = useRef<HTMLButtonElement>(null);
  const grab = useRef<{ y: number; moved: number } | null>(null);
  const first = useRef(true);

  const number = Number(amount.replace(/,/g, ""));
  const valid = amount.trim() !== "" && Number.isFinite(number) && number >= 0;
  const gbp = !valid ? 0 : unit === "SOL" ? number * rates.solGbp : unit === "USD" ? number * rates.gbpPerUsd : number;
  const purse = purseFromGbp(gbp);
  const columns = [
    { metal: "gold", name: "Galleons", coins: stack(purse.galleons), of: 22 },
    { metal: "silver", name: "Sickles", coins: purse.sickles, of: 16 },
    { metal: "bronze", name: "Knuts", coins: purse.knuts, of: 28 },
  ] as const;
  const coins = columns[0].coins + columns[1].coins + columns[2].coins;

  // Each new sum drops into the tubes with a rattle.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reducedMotion() || coins === 0) return;
    const taps = Math.min(7, coins);
    const timers = Array.from({ length: taps }, (_, i) => window.setTimeout(() => clink(i % 3 === 0 ? "gold" : i % 3 === 1 ? "silver" : "bronze", 0.55), 60 + i * 55));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [count, purse.galleons, purse.sickles, purse.knuts, coins]);

  const crank = () => {
    thud(0.6);
    tick();
    setPull(0);
    setCount((n) => n + 1);
    const el = lever.current;
    if (el && !reducedMotion()) {
      el.classList.remove("pulled");
      void el.offsetWidth;
      el.classList.add("pulled");
    }
  };

  const nudge = (direction: 1 | -1) => {
    const step = number >= 1000 ? 100 : number >= 100 ? 10 : number >= 10 ? 1 : number >= 1 ? 0.5 : 0.1;
    const next = Math.max(0, Math.round(((valid ? number : 0) + direction * step) * 100) / 100);
    setAmount(String(next));
    tick(0.6);
  };

  return (
    <div className="machine">
      <div className="machine-face">
        <div className="tubes" aria-hidden="true" key={count}>
          {columns.map((column) => (
            <div key={column.metal} className={`tube ${column.metal}`}>
              <div className="glass" style={{ "--of": column.of } as React.CSSProperties}>
                {Array.from({ length: column.coins }, (_, i) => (
                  <i key={i} style={{ "--n": i } as React.CSSProperties} />
                ))}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/art/coin-${column.metal}-s.webp`} alt="" width={72} height={72} loading="lazy" />
            </div>
          ))}
        </div>
        <button
          type="button"
          className="lever"
          ref={lever}
          aria-label="Pull the lever to count it out again"
          style={{ "--pull": pull } as React.CSSProperties}
          onClick={() => {
            if (!grab.current || grab.current.moved < 6) crank();
            grab.current = null;
          }}
          onPointerDown={(event) => {
            grab.current = { y: event.clientY, moved: 0 };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!grab.current || !event.buttons) return;
            const moved = Math.max(0, Math.min(56, event.clientY - grab.current.y));
            grab.current.moved = Math.max(grab.current.moved, moved);
            setPull(moved / 56);
          }}
          onPointerUp={() => {
            if (grab.current && grab.current.moved >= 6) {
              if (grab.current.moved > 28) crank();
              else setPull(0);
            }
          }}
          onPointerCancel={() => {
            grab.current = null;
            setPull(0);
          }}
        >
          <i className="lever-arm">
            <i className="lever-knob" />
          </i>
          <span>Pull</span>
        </button>
      </div>

      <div className="convert-row">
        <button type="button" className="step" aria-label="Less" onClick={() => nudge(-1)}>
          −
        </button>
        <label className="visually-hidden" htmlFor="convert-amount">
          Amount
        </label>
        <input id="convert-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} aria-invalid={!valid} />
        <button type="button" className="step" aria-label="More" onClick={() => nudge(1)}>
          +
        </button>
      </div>
      <div className="tokens" role="group" aria-label="Paying in">
        {UNITS.map((option) => (
          <button
            key={option.unit}
            type="button"
            className="token"
            data-unit={option.unit}
            aria-pressed={unit === option.unit}
            aria-label={option.name}
            onClick={() => {
              setUnit(option.unit);
              clink("gold", 0.7);
            }}
          >
            <b aria-hidden="true">{option.sign}</b>
            <span>{option.unit}</span>
          </button>
        ))}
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
