"use client";
/** Burns as they happen: one line above the map, and the full list inside the bank. Only real burns from the chain, or your own pretend ones, marked as such. */
import { useEffect, useState } from "react";
import { ITEM_BY_ID } from "@/lib/items";
import { LIVE } from "@/lib/site";
import { ago, coins } from "./format";
import { FlameIcon } from "./Icons";
import { ItemArt } from "./ItemArt";
import { useUi, type Burn } from "./ui";

const useNow = () => {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => { const t = setInterval(() => setNow(Date.now() / 1000), 30_000); return () => clearInterval(t); }, []);
  return now;
};
const Words = ({ burn }: { burn: Burn }) => <><b>{burn.who}</b> burned <em>{coins(burn.amount)}{burn.demo && " pretend"}</em> for {ITEM_BY_ID.get(burn.itemId)?.name ?? "a treasure"}</>;

export function BurnLine() {
  const burns = useUi((u) => u.burns), [turn, setTurn] = useState(0), now = useNow(), some = burns.slice(0, 6), burn = some[turn % Math.max(1, some.length)];
  // A new burn goes straight to the front.
  useEffect(() => setTurn(0), [burns[0]?.id]);
  useEffect(() => { if (some.length < 2) return; const t = setInterval(() => setTurn((n) => n + 1), 5_000); return () => clearInterval(t); }, [some.length]);
  if (!burn) return null;
  return <p className="burn-line"><FlameIcon /><span key={burn.id} className="burn-line-words"><Words burn={burn} /> <small>{burn.time ? ago(burn.time, now) : ""}</small></span></p>;
}
export function BurnList() {
  const burns = useUi((u) => u.burns), now = useNow();
  return (
    <section className="burns" aria-labelledby="burns-title">
      <h3 id="burns-title"><i className="live-dot" aria-hidden="true" />Latest burns</h3>
      {burns.length ? <ul>{burns.slice(0, 8).map((b) => <li key={b.id} data-demo={b.demo}><ItemArt id={b.itemId} size={34} /><p><Words burn={b} /></p><small>{b.time ? ago(b.time, now) : ""}</small></li>)}</ul>
        : <p className="fine">{LIVE ? "No burns seen yet tonight. The next one shows up here." : "This is the demo. Anything you burn is pretend, and shows up here."}</p>}
    </section>
  );
}
