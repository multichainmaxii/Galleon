"use client";
import { useEffect, useId, useState, type CSSProperties, type FormEvent } from "react";
import { loadOwls, sendOwl } from "@/lib/client/owls";
import { nameFor } from "@/lib/look";
import { clean, OWL_LIMIT } from "@/lib/owltext";
import { LIVE_OWLS } from "@/lib/site";
import { emit, useStore } from "@/lib/store";
import type { Owl } from "@/lib/types";
import { ago, short } from "./format";
import { HousePosts } from "./NewsPanel";
import { Panel, Tabs } from "./Panel";
import { openWallet, toast, useUi } from "./ui";
import { SHOP } from "./names";

type Tab = "write" | "inbox" | "street" | "house";
/** Seals are drawn from the sender, so the same friend always has the same wax. */
const wax = (id: string) => [...id].reduce((n, c) => n + c.charCodeAt(0), 0) % 5;

function Letter({ owl, mine, now }: { owl: Owl; mine: boolean; now: number }) {
  const crowd = useStore((s) => s.crowd), to = owl.to === null ? "the whole street" : crowd.find((w) => w.wallet === owl.to)?.name ?? (owl.to.startsWith("demo-") ? "a regular" : short(owl.to));
  return (
    <li className="letter sheet">
      <span className="seal" style={{ "--wax": wax(owl.from) } as CSSProperties} aria-hidden="true" />
      <p className="letter-from"><strong>{mine ? "You" : owl.fromName}</strong> to {to}</p>
      <p className="letter-text">{owl.text}</p>
      <p className="letter-meta">{ago(owl.time, now)} <span className="letter-tag">{!owl.demo ? "On chain" : mine ? "On this device" : "Demo owl"}</span>
        {!owl.demo && /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(owl.id) && <a href={`https://solscan.io/tx/${owl.id}`} target="_blank" rel="noreferrer">See it<span className="sr"> on the chain, opens a new tab</span></a>}
      </p>
    </li>
  );
}
function Letters({ owls, mine, empty }: { owls: Owl[]; mine: (o: Owl) => boolean; empty: string }) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => { const t = setInterval(() => setNow(Date.now() / 1000), 30_000); return () => clearInterval(t); }, []);
  return owls.length ? <ul className="letters">{owls.map((o) => <Letter key={o.id} owl={o} mine={mine(o)} now={now} />)}</ul> : <p className="empty">{empty}</p>;
}

function Write({ onSent }: { onSent: (o: Owl) => void }) {
  const id = useId(), me = useStore((s) => s.me), crowd = useStore((s) => s.crowd), wallet = useUi((u) => u.wallet);
  const [all, setAll] = useState(true), [to, setTo] = useState(""), [text, setText] = useState(""), [busy, setBusy] = useState(false), [sure, setSure] = useState(false), [problem, setProblem] = useState<{ text: string; signature?: string } | null>(null);
  const length = [...text].length, friends = crowd.filter((w) => !LIVE_OWLS || !w.demo).slice(0, 14);
  const change = (run: () => void) => { run(); setProblem(null); setSure(false); };
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const words = clean(text), where = to.trim();
    if (!words.ok) return setProblem({ text: words.reason });
    if (!all && !where) return setProblem({ text: "Tell the owl which wallet to look for." });
    if (LIVE_OWLS && !wallet?.publicKey) return openWallet();
    if (LIVE_OWLS && !sure) return setSure(true);
    setBusy(true);
    const done = await sendOwl({ to: all ? null : where, text, fromName: me?.name, wallet });
    setBusy(false); setSure(false);
    if (!done.ok) return setProblem({ text: done.message, signature: done.signature });
    emit({ type: "owl", owl: done.owl });
    setText(""); setProblem(null);
    toast(done.mode === "demo" ? "Off it flies! This owl stays on your device." : "Your owl is on the chain for all to read.");
    onSent(done.owl);
  };
  return (
    <form className="write" onSubmit={(e) => void send(e)}>
      <p className="notice" data-live={LIVE_OWLS}>{LIVE_OWLS
        ? <><strong>Public, forever.</strong> Your owl goes on the Solana chain with your address. Anyone can read it and nobody can delete it. A small SOL network fee applies.</>
        : <><strong>Practice owl.</strong> It flies on your street and is kept on this device only. Nobody else receives it.</>}</p>
      <div className="sheet write-sheet">
        <fieldset className="write-to"><legend>Who is it for?</legend>
          <label><input type="radio" name={`${id}to`} checked={all} onChange={() => change(() => setAll(true))} /><span>The whole street</span></label>
          <label><input type="radio" name={`${id}to`} checked={!all} onChange={() => change(() => setAll(false))} /><span>One wizard</span></label>
        </fieldset>
        {!all && <div className="field">
          <label htmlFor={`${id}who`}>Wallet address{friends.length ? ", or pick somebody on the Row" : ""}</label>
          <input id={`${id}who`} value={to} onChange={(e) => change(() => setTo(e.target.value))} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={44} placeholder="Solana wallet address" />
          {friends.length > 0 && <div className="friends" role="group" aria-label="Wizards on the Row">{friends.map((w) => <button key={w.wallet} type="button" aria-pressed={to === w.wallet} onClick={() => change(() => setTo(w.wallet))}>{w.name}</button>)}</div>}
        </div>}
        <div className="field">
          <label htmlFor={`${id}text`}>Your letter</label>
          <textarea id={`${id}text`} rows={3} value={text} onChange={(e) => change(() => setText([...e.target.value].slice(0, OWL_LIMIT).join("")))} aria-describedby={`${id}count`} placeholder="Dear alley, today I am splendid because&hellip;" />
          <p id={`${id}count`} className="count">{OWL_LIMIT - length} characters left. <span>Signed, {me?.name ?? nameFor("me")}</span></p>
        </div>
      </div>
      {problem && <p className="problem" role="alert">{problem.text}{problem.signature && <> <a href={`https://solscan.io/tx/${problem.signature}`} target="_blank" rel="noreferrer">See the transaction</a></>}</p>}
      <button className="btn btn-gold btn-wide" disabled={busy}>{busy ? "Tying the ribbon\u2026" : LIVE_OWLS && !wallet?.publicKey ? "Connect a wallet to send" : sure ? "Yes, post it publicly for good" : "Send the owl"}</button>
    </form>
  );
}

export default function OwlPanel() {
  const place = SHOP.owls, owls = useStore((s) => s.owls), me = useStore((s) => s.me?.wallet), [tab, setTab] = useState<Tab>("write");
  useEffect(() => { void loadOwls(); }, []);
  const mine = (o: Owl) => o.from === "me" || o.from === me, inbox = owls.filter((o) => o.to !== null && (o.to === me || mine(o))), street = owls.filter((o) => o.kind === "street"), got = inbox.filter((o) => o.to === me).length;
  return (
    <Panel title={place.name} tag={place.tag} className="panel-owls">
      <Tabs label="Owl post" value={tab} onChange={setTab} tabs={[{ id: "write", name: "Write" }, { id: "inbox", name: "Inbox", count: got }, { id: "street", name: "Street" }, { id: "house", name: "House" }]}>
        {tab === "write" && <Write onSent={(o) => {
          setTab(o.to ? "inbox" : "street");
          // The button that was pressed is gone, so the keyboard waits on the tab where the letter landed.
          requestAnimationFrame(() => document.querySelector<HTMLElement>(".panel-owls [role=tab][aria-selected=true]")?.focus({ preventScroll: true }));
        }} />}
        {tab === "inbox" && <Letters owls={inbox} mine={mine} empty={LIVE_OWLS ? "No owls on your windowsill yet. Letters to your wallet, and the ones you send, land here." : "Your windowsill is clear. In demo mode only the owls you send to one wizard are kept here."} />}
        {tab === "street" && <Letters owls={street} mine={mine} empty="The street is reading quietly. Be the first to write." />}
        {tab === "house" && <HousePosts />}
      </Tabs>
    </Panel>
  );
}
