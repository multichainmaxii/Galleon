"use client";
import { useEffect, useState } from "react";
import { DEMO_BALANCE, resetDemo } from "@/lib/client/shop";
import { itemsIn, RARITY, type Item, type ShopId, type Slot } from "@/lib/items";
import { LIVE } from "@/lib/site";
import { useStore } from "@/lib/store";
import { ConfirmBurn } from "./ConfirmBurn";
import { coins, TICKER } from "./format";
import { EyeIcon, FlameIcon, PLACE_ICON, PurseIcon, TickIcon } from "./Icons";
import { ItemArt } from "./ItemArt";
import { Panel } from "./Panel";
import { openWallet, toast, tryOn, useUi } from "./ui";
import { takeOff, wear } from "./wizard";
import { SHOP } from "./names";

const SHELF: Record<Slot, string> = { wand: "Wands", pet: "Companions", robe: "Robes", hat: "Hats", scarf: "Scarves", guild: "Guild colours" };

function Purse() {
  const balance = useStore((s) => s.balance), spent = useStore((s) => s.demoBurned), wallet = useUi((u) => u.wallet), [sure, setSure] = useState(false);
  if (LIVE && !wallet?.publicKey) return (
    <div className="purse"><PurseIcon /><p><strong>Try on anything you like</strong><span>Connect a wallet when you are ready to burn.</span></p><button type="button" className="btn btn-small btn-gold" onClick={openWallet}>Connect</button></div>
  );
  return (
    <div className="purse">
      <PurseIcon />
      <p><strong>{balance === null ? "Counting\u2026" : coins(balance)}</strong><span>{LIVE ? `${TICKER} in your wallet` : "pretend coins to spend"}</span></p>
      {!LIVE && spent > 0 && (sure
        ? <button type="button" className="btn btn-small btn-ember" autoFocus onBlur={() => setSure(false)} onClick={() => { resetDemo(); setSure(false); toast(`Purse refilled to ${coins(DEMO_BALANCE)}. The demo trunk is empty again.`); }}>Empty trunk and refill</button>
        : <button type="button" className="btn btn-small btn-cream" onClick={() => setSure(true)}>Start over</button>)}
    </div>
  );
}

function Card({ item, drawn, onBurn }: { item: Item; drawn: boolean; onBurn: () => void }) {
  const owned = useStore((s) => s.owned.includes(item.id)), worn = useStore((s) => s.me?.outfit[item.slot] === item.id), trying = useStore((s) => s.trying === item.id);
  const stock = useStore((s) => s.stock[item.id]), balance = useStore((s) => s.balance), rarity = RARITY[item.rarity];
  const left = stock ? Math.max(0, stock.limit - stock.sold) : null, gone = left === 0 && !owned, shy = balance !== null && balance < item.price && !owned;
  return (
    <li className="item" data-item={item.id} data-rarity={item.rarity} data-owned={owned} data-trying={trying}>
      <div className="item-tile">{drawn && <ItemArt id={item.id} size={92} />}</div>
      <div className="item-words">
        <p className="item-tags">
          <span className="tag tag-rarity">{rarity.label}</span>
          {owned && <span className="tag tag-owned"><TickIcon />Yours</span>}
          {item.limit && <span className="tag tag-stock">{left === null ? `Only ${item.limit} ever` : left === 0 ? "All gone" : `${left} of ${item.limit} left`}</span>}
        </p>
        <h4>{item.name}</h4>
        <p className="item-blurb">{item.blurb}</p>
        <p className="item-price"><FlameIcon />{coins(item.price)}<small>{TICKER}</small></p>
      </div>
      <div className="item-buttons">
        {owned ? (
          <button type="button" className={`btn ${worn ? "btn-cream" : "btn-oak"}`} aria-label={`${worn ? "Remove" : "Wear"} ${item.name}`} onClick={() => (worn ? takeOff(item.slot) : wear(item.id))}>{worn ? "Remove" : item.shop === "robes" ? "Wear it" : item.slot === "pet" ? "Bring along" : "Carry it"}</button>
        ) : (
          <>
            <button type="button" className="btn btn-cream" aria-pressed={trying} aria-label={`Try on ${item.name}`} onClick={() => tryOn(trying ? null : item.id)}><EyeIcon />{trying ? "Trying" : "Try on"}</button>
            <button type="button" className="btn btn-ember" disabled={gone || shy} aria-label={`Burn ${coins(item.price)} for ${item.name}`} onClick={onBurn}>{gone ? "All gone" : shy ? "Purse too light" : "Burn to claim"}</button>
          </>
        )}
      </div>
    </li>
  );
}

export default function ShopPanel({ shop }: { shop: ShopId }) {
  const place = SHOP[shop], Icon = PLACE_ICON[shop], items = itemsIn(shop), slots = [...new Set(items.map((i) => i.slot))], [asking, setAsking] = useState<Item | null>(null), [drawn, setDrawn] = useState(0), count = items.length;
  // The words come at once; the pictures follow one a frame or so, top shelf first, so the walk to the door never stutters.
  useEffect(() => { if (drawn >= count) return; const t = setTimeout(() => setDrawn(drawn + 1), 24); return () => clearTimeout(t); }, [drawn, count]);
  // After a purchase the button that opened the dialog is gone, so land on the new one.
  const close = () => {
    const id = asking?.id;
    setAsking(null);
    requestAnimationFrame(() => { if (id && document.activeElement === document.body) document.querySelector<HTMLElement>(`[data-item="${id}"] button`)?.focus({ preventScroll: true }); });
  };
  return (
    <Panel title={place.name} tag={place.tag} icon={<Icon />}>
      <Purse />
      {slots.map((slot) => (
        <section key={slot} className="shelf">
          <h3 className={slots.length > 1 ? "shelf-name" : "sr"}>{SHELF[slot]}</h3>
          <ul className="items">{items.filter((i) => i.slot === slot).map((i) => <Card key={i.id} item={i} drawn={items.indexOf(i) < drawn} onBurn={() => setAsking(i)} />)}</ul>
        </section>
      ))}
      {asking && <ConfirmBurn item={asking} onClose={close} />}
    </Panel>
  );
}
