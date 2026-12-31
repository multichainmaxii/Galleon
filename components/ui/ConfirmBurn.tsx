"use client";
/** Nothing is ever burned without passing through here. */
import { useState } from "react";
import { buy, type BuyStage } from "@/lib/client/shop";
import type { Item } from "@/lib/items";
import { encodeLook } from "@/lib/look";
import { LIVE } from "@/lib/site";
import { emit, getState, setState, useStore } from "@/lib/store";
import { Dialog } from "./Dialog";
import { coins, short, TICKER } from "./format";
import { FlameIcon } from "./Icons";
import { ItemArt } from "./ItemArt";
import { openWallet, popItem, useUi } from "./ui";
import { refreshStats, refreshStock } from "./useStreetData";
import { wear } from "./wizard";

const STAGE: Record<BuyStage, string> = { checking: "Checking the shelf\u2026", signing: "Waiting for your wallet\u2026", confirming: "The chain is thinking\u2026" };

export function ConfirmBurn({ item, onClose }: { item: Item; onClose: () => void }) {
  const wallet = useUi((u) => u.wallet), balance = useStore((s) => s.balance);
  const [stage, setStage] = useState<BuyStage | null>(null), [problem, setProblem] = useState<{ text: string; signature?: string; final: boolean } | null>(null);
  const needsWallet = LIVE && !wallet?.publicKey, amount = coins(item.price);

  const go = async () => {
    setProblem(null);
    setStage("checking");
    const me = getState().me;
    const done = await buy(item.id, { wallet, lookCode: me ? encodeLook(me.look) : null, onStage: setStage });
    setStage(null);
    if (!done.ok) {
      // After these, another press could pay twice or cannot help.
      setProblem({ text: done.message, signature: done.signature, final: ["timeout", "too-late", "owned", "sold-out", "price-changed"].includes(done.reason) });
      return;
    }
    const { stats } = getState();
    if (done.mode === "live" && stats && stats.burned !== null) setState({ stats: { ...stats, burned: stats.burned + item.price } });
    setState({ trying: null });
    wear(item.id);
    emit({ type: "burn", itemId: item.id, amount: item.price });
    popItem(item.id, item.price);
    if (done.mode === "live") { void refreshStats(); void refreshStock(); }
    onClose();
  };

  return (
    <Dialog label={`Burn ${amount} ${TICKER} for ${item.name}`} locked={stage !== null} onClose={onClose}>
      <div className="confirm">
        <ItemArt id={item.id} size={132} />
        <h2>{item.name}</h2>
        <p className="confirm-sum"><FlameIcon />{amount} <small>{LIVE ? TICKER : `pretend ${TICKER}`}</small></p>
        {LIVE ? (
          <p>This burns exactly <strong>{amount} {TICKER}</strong>{wallet?.publicKey ? <> from wallet <strong>{short(wallet.publicKey)}</strong></> : null}, <strong>for good</strong>. Nobody can bring it back: not us, not you, not the goblins at the bank. A small SOL network fee applies.</p>
        ) : (
          <p>This burns exactly <strong>{amount} pretend coins</strong> from your demo purse, for good. It is a demo: no real {TICKER} is touched and nothing leaves your wallet.</p>
        )}
        {LIVE && item.limit && <p className="confirm-after">Only {item.limit} exist. If somebody claims the last one seconds before you, your burn still stands but earns no piece.</p>}
        {balance !== null && <p className="confirm-after">In your {LIVE ? "wallet" : "demo purse"}: {coins(balance)}{balance >= item.price ? <>. Afterwards: {coins(balance - item.price)}</> : null}</p>}
        {problem && (
          <p className="problem" role="alert">{problem.text}{problem.signature && <> <a href={`https://solscan.io/tx/${problem.signature}`} target="_blank" rel="noreferrer">See the transaction</a></>}</p>
        )}
        <div className="confirm-buttons">
          {needsWallet ? <button type="button" className="btn btn-gold" onClick={() => { onClose(); openWallet(); }}>Connect a wallet first</button>
            : !problem?.final && <button type="button" className="btn btn-ember" disabled={stage !== null} onClick={() => void go()}>{stage ? STAGE[stage] : LIVE ? `Burn ${amount} for good` : `Burn ${amount} pretend coins`}</button>}
          <button type="button" className="btn btn-cream" disabled={stage !== null} onClick={onClose} data-first>{problem?.final ? "Close" : "Keep my gold"}</button>
        </div>
        <p className="sr" role="status">{stage ? STAGE[stage] : ""}</p>
      </div>
    </Dialog>
  );
}
