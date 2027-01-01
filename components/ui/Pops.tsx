"use client";
/** Short-lived celebrations and messages. */
import { useEffect } from "react";
import { ITEM_BY_ID } from "@/lib/items";
import { LIVE } from "@/lib/site";
import { coins, TICKER } from "./format";
import { ItemArt } from "./ItemArt";
import { setUi, useUi } from "./ui";

export function Pops() {
  const pop = useUi((u) => u.pop), toast = useUi((u) => u.toast), item = pop ? ITEM_BY_ID.get(pop.itemId) : undefined;
  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setUi({ pop: null }), 3400);
    return () => clearTimeout(t);
  }, [pop]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setUi({ toast: null }), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <>
      <div className="pop-stage" role="status">
        {pop && item && (
          <div className="pop" key={pop.id} data-slot={item.slot}>
            <ItemArt id={item.id} size={item.slot === "wand" ? 300 : 168} shape="wide" />
            <strong>+1 {item.name}</strong>
            <span>{coins(pop.amount)} {LIVE ? `${TICKER} burned for good` : "pretend coins burned"}</span>
          </div>
        )}
      </div>
      <div className="toast-stage" role="status">{toast && <p className="toast" key={toast.id}>{toast.text}</p>}</div>
    </>
  );
}
