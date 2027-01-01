"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { get } from "@/lib/client/wire";
import { LIVE, TOKEN } from "@/lib/site";
import { useStore } from "@/lib/store";
import { useUi } from "./ui";
import type { Candle } from "@/lib/types";
import { useTicker } from "./BurnCounter";
import { BurnList } from "./BurnFeed";
import { Chart } from "./Chart";
import { coins, percent, TICKER, usd } from "./format";
import { ArrowIcon } from "./Icons";
import { Panel, Tabs } from "./Panel";
import { SHOP } from "./names";

type Range = "day" | "week" | "all";
const RANGES = [{ id: "day", name: "Day" }, { id: "week", name: "Week" }, { id: "all", name: "All time" }] as const;

/** The count, and a galleon going the same way. Apart from the rest, so a rolling number does not redraw the chart. */
function Burned() {
  const burned = useStore((s) => s.stats?.burned ?? null), demo = useStore((s) => s.demoBurned), lost = useUi((u) => u.statsLost), rolling = useTicker(burned ?? 0);
  const share = burned === null ? null : (burned / TOKEN.struck) * 100, total = burned === null ? (lost ? "Not known yet" : "Counting\u2026") : coins(rolling);
  return (
    <div className="vault-burned">
      <p><strong data-words={burned === null || undefined} style={{ "--n": burned === null ? 0 : coins(burned).length } as CSSProperties}>{total}</strong><span>Burned for good</span><small>{share === null ? `of ${coins(TOKEN.struck)} ever struck` : `${share < 0.01 && share > 0 ? "under 0.01" : share.toFixed(2)}% of the ${coins(TOKEN.struck)} ever struck`}</small></p>
      <span className="vault-coin" aria-hidden="true"><i><b /></i></span>
      {!LIVE && demo > 0 && <p className="vault-demo">Your demo burns: {coins(demo)} pretend coins, not counted above</p>}
    </div>
  );
}

export default function VaultPanel() {
  const place = SHOP.vault, stats = useStore((s) => s.stats);
  const [range, setRange] = useState<Range>("week"), [chart, setChart] = useState<{ range: Range; candles: Candle[] } | null>(null), [problem, setProblem] = useState<string | null>(null), [tries, setTries] = useState(0);
  useEffect(() => {
    let old = false;
    void get<Candle[]>(`/api/chart?range=${range}`).then((got) => {
      if (old) return;
      setProblem(got.ok ? null : got.message);
      if (got.ok) setChart({ range, candles: got.data });
    });
    return () => { old = true; };
  }, [range, tries]);
  const change = stats?.change24h ?? null;

  return (
    <Panel title={place.name} tag={place.tag} className="panel-vault"
      foot={<a className="btn btn-gold btn-wide" href={TOKEN.buy} target="_blank" rel="noreferrer">Get {TICKER} on pump.fun<ArrowIcon /><span className="sr"> (opens a new tab)</span></a>}>
      <Burned />
      <dl className="facts">
        <div><dt>Price</dt><dd>{usd(stats?.priceUsd ?? null)}</dd></div>
        <div><dt>Market cap</dt><dd>{usd(stats?.marketCap ?? null)}</dd></div>
        <div data-way={change === null || change === 0 ? undefined : change > 0 ? "up" : "down"}><dt>24 hours</dt><dd>{percent(change)}</dd></div>
      </dl>
      <Tabs label="Chart range" tabs={RANGES} value={range} onChange={(r) => { setProblem(null); setRange(r); }}>
        <div className="chart-box" data-stale={chart !== null && chart.range !== range && !problem} aria-busy={!problem && chart?.range !== range}>
          {problem ? <div className="empty"><p>{problem}</p><button type="button" className="btn btn-small" onClick={() => { setProblem(null); setTries(tries + 1); }}>Try again</button></div>
            : !chart ? <p className="empty">Unrolling the chart&hellip;</p>
            : chart.candles.length < 2 ? <p className="empty">Not enough trades to draw yet.</p>
            : <Chart candles={chart.candles} hours={chart.range === "day"} />}
        </div>
      </Tabs>
      <BurnList />
      <p className="fine">Prices come from public market data and can lag. They are for looking at, not advice.</p>
    </Panel>
  );
}
