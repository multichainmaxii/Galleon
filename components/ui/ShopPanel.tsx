"use client";
import { memo, startTransition, useCallback, useEffect, useState } from "react";
import { DEMO_BALANCE, resetDemo } from "@/lib/client/shop";
import { itemsIn, RARITY, type Item, type ShopId, type Slot } from "@/lib/items";
import { LIVE } from "@/lib/site";
import { useStore } from "@/lib/store";
import { ConfirmBurn } from "./ConfirmBurn";
import { coins, TICKER } from "./format";
import { TickIcon } from "./Icons";
import { ItemArt, lie, stands } from "./ItemArt";
import { Panel } from "./Panel";
import { openWallet, toast, tryOn, useUi } from "./ui";
import { takeOff, wear } from "./wizard";
import { SHOP } from "./names";

const SHELF: Record<Slot, string> = { wand: "Wands", pet: "Companions", robe: "Robes", hat: "Hats", scarf: "Scarves", guild: "Guild colours" };

/** What it says where the price was, once you are wearing it. */
const ON: Partial<Record<Slot, string>> = { wand: "Yours, in hand", pet: "Yours, beside you" };

/** Fetches what comes next one file at a time, the seal first, so nothing scrolls into view blank. Held on to, or the browser drops them. */
const warm = new Map<string, HTMLImageElement>();
function fetchAhead(urls: string[]) {
  let stop = false;
  const next = () => {
    const url = urls.find((u) => !warm.has(u));
    if (stop || !url) return;
    const img = new Image();
    warm.set(url, img);
    img.onload = img.onerror = next;
    img.src = url;
  };
  next();
  return () => { stop = true; };
}

/** The struck coin is the one solid object in a shop. */
const Coin = () => <img className="purse-coin" src="/ui/coin.webp" width={44} height={44} alt="" decoding="sync" draggable={false} />;

function Purse() {
  const balance = useStore((s) => s.balance), spent = useStore((s) => s.demoBurned), wallet = useUi((u) => u.wallet), [sure, setSure] = useState(false);
  if (LIVE && !wallet?.publicKey) return (
    <div className="purse purse-ask"><Coin /><p><strong>Try on anything you like</strong><span>Connect a wallet when you are ready to burn.</span></p><button type="button" className="btn btn-small btn-gold" onClick={openWallet}>Connect</button></div>
  );
  return (
    <div className="purse">
      <Coin />
      <p><strong>{balance === null ? "Counting\u2026" : coins(balance)}</strong><span>{LIVE ? `${TICKER} in your wallet` : "pretend coins to spend"}</span></p>
      {!LIVE && spent > 0 && (sure
        ? <button type="button" className="btn btn-small btn-gold" autoFocus onBlur={() => setSure(false)} onClick={() => { resetDemo(); setSure(false); toast(`Purse refilled to ${coins(DEMO_BALANCE)}. The demo trunk is empty again.`); }}>Empty trunk and refill</button>
        : <button type="button" className="btn btn-small" onClick={() => setSure(true)}>Start over</button>)}
    </div>
  );
}

const Card = memo(function Card({ item, drawn, onBurn }: { item: Item; drawn: boolean; onBurn: (item: Item) => void }) {
  const owned = useStore((s) => s.owned.includes(item.id)), worn = useStore((s) => s.me?.outfit[item.slot] === item.id), trying = useStore((s) => s.trying === item.id);
  const stock = useStore((s) => s.stock[item.id]), balance = useStore((s) => s.balance);
  const left = stock ? Math.max(0, stock.limit - stock.sold) : null, gone = left === 0 && !owned, shy = balance !== null && balance < item.price && !owned;
  // Wands lie across the pane, upright things stand beside their words, and a legend has the whole window.
  const form = item.slot === "wand" ? "wide" : item.rarity === "legendary" ? "grand" : "beside";
  return (
    <li className="item" data-item={item.id} data-form={form} data-slot={item.slot} data-rarity={item.rarity} data-owned={owned} data-trying={trying} data-gone={gone}>
      <div className="item-lit" data-stands={stands(item)} style={lie(item.id)}>{drawn && <ItemArt id={item.id} size={form === "wide" ? 350 : 240} shape="wide" />}</div>
      <div className="item-words">
        <h4>{item.name}</h4>
        <p className="item-kind"><span>{RARITY[item.rarity].label}</span>{item.limit && <>, {left === null ? `only ${item.limit} ever` : left === 0 ? "all gone" : `${left} of ${item.limit} left`}</>}</p>
        <p className="item-blurb">{item.blurb}</p>
      </div>
      <div className="item-deal">
        {owned ? <p className="item-price"><strong><TickIcon />{worn ? ON[item.slot] ?? "Yours, worn now" : "Yours"}</strong><small>for {coins(item.price)} {TICKER}</small></p>
          : <p className="item-price">{coins(item.price)}<small>{TICKER}</small></p>}
        {owned ? (
          <button type="button" className={`btn ${worn ? "" : "btn-oak"}`} aria-label={`${worn ? "Remove" : "Wear"} ${item.name}`} onClick={() => (worn ? takeOff(item.slot) : wear(item.id))}>{worn ? "Remove" : item.shop === "robes" ? "Wear it" : item.slot === "pet" ? "Bring along" : "Carry it"}</button>
        ) : (
          <>
            <button type="button" className="btn" aria-pressed={trying} aria-label={`Try on ${item.name}`} onClick={() => tryOn(trying ? null : item.id)}>{trying ? "Trying" : "Try on"}</button>
            <button type="button" className="btn btn-ember" disabled={gone || shy} aria-label={`Burn ${coins(item.price)} for ${item.name}`} onClick={() => onBurn(item)}>{gone ? "All gone" : shy ? "Purse too light" : "Burn to claim"}</button>
          </>
        )}
      </div>
    </li>
  );
});

export default function ShopPanel({ shop }: { shop: ShopId }) {
  const place = SHOP[shop], items = itemsIn(shop), slots = [...new Set(items.map((i) => i.slot))], [asking, setAsking] = useState<Item | null>(null), [drawn, setDrawn] = useState(0), count = items.length;
  // The words come at once; the pictures follow one a frame or so, top shelf first, so the walk to the door never stutters.
  useEffect(() => { if (drawn >= count) return; const t = setTimeout(() => setDrawn(drawn + 1), 24); return () => clearTimeout(t); }, [drawn, count]);
  useEffect(() => { if (drawn >= count) return fetchAhead(["/ui/seal.webp", ...itemsIn(shop).map((i) => `/items/${i.id}.webp`)]); }, [drawn, count, shop]);
  // The dialog is built in slices, not all inside the tap, so a slow phone does not miss a frame.
  const ask = useCallback((i: Item) => startTransition(() => setAsking(i)), []);
  // Back to the button that opened the dialog, or after a purchase to the one that took its place.
  const close = () => {
    const id = asking?.id;
    setAsking(null);
    requestAnimationFrame(() => { if (id && document.activeElement === document.body) [...document.querySelectorAll<HTMLElement>(`[data-item="${id}"] button:not(:disabled)`)].at(-1)?.focus({ preventScroll: true }); });
  };
  return (
    <Panel title={place.name} tag={place.tag}>
      <Purse />
      {slots.map((slot) => (
        <section key={slot} className="shelf">
          <h3 className={slots.length > 1 ? "shelf-name" : "sr"}>{SHELF[slot]}</h3>
          <ul className="items">{items.filter((i) => i.slot === slot).map((i) => <Card key={i.id} item={i} drawn={items.indexOf(i) < drawn} onBurn={ask} />)}</ul>
        </section>
      ))}
      {asking && <ConfirmBurn item={asking} onClose={close} />}
    </Panel>
  );
}
