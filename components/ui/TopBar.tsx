"use client";
import { useRef, useState } from "react";
import { TOKEN, X_URL } from "@/lib/site";
import { setState, useStore } from "@/lib/store";
import { BurnCounter } from "./BurnCounter";
import { copyText, short } from "./format";
import { CopyIcon, HatIcon, MutedIcon, PurseIcon, SoundIcon, TickIcon, XIcon } from "./Icons";
import { STREET_NAME } from "./names";
import { Portrait } from "./Portrait";
import { Sign } from "./Sign";
import { backToGate, openBuilder, openWallet, useUi } from "./ui";

function Address() {
  const [said, setSaid] = useState<"" | "yes" | "no">(""), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copy = async () => {
    setSaid((await copyText(TOKEN.mint)) ? "yes" : "no");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaid(""), 1800);
  };
  return (
    <button type="button" className="address" onClick={() => void copy()} data-said={said} aria-label={`Copy the $GALLEON contract address, ${TOKEN.mint}`}>
      <code>{TOKEN.mint}</code>
      {said === "yes" ? <TickIcon /> : <CopyIcon />}
      <span className="address-said" role="status">{said === "yes" ? "Address copied" : said === "no" ? "Press and hold to copy" : ""}</span>
    </button>
  );
}

export function TopBar() {
  const sound = useStore((s) => s.sound), me = useStore((s) => s.me), wallet = useUi((u) => u.wallet), entered = useUi((u) => u.entered);
  return (
    <header className="topbar">
      <button type="button" className="wordmark" onClick={backToGate} tabIndex={entered ? 0 : -1} aria-label={`${STREET_NAME}, back to the front gate`}><Sign text={STREET_NAME} size={19} /></button>
      <div className="topbar-line">
        <Address />
        <a className="btn btn-icon btn-cream" href={X_URL} target="_blank" rel="noreferrer" aria-label="Galleon on X, opens a new tab"><XIcon /></a>
      </div>
      <div className="topbar-tools">
        <BurnCounter />
        <button type="button" className="btn btn-icon btn-oak me-button" data-wizard onClick={openBuilder} aria-label="Build or change your wizard">
          {me ? <Portrait look={me.look} outfit={me.outfit} size={40} /> : <HatIcon />}
        </button>
        <button type="button" className="btn btn-icon btn-cream" aria-pressed={sound} aria-label="Sound" title={sound ? "Sound is on" : "Sound is off"} onClick={() => setState({ sound: !sound })}>
          {sound ? <SoundIcon /> : <MutedIcon />}
        </button>
        <button type="button" className="btn btn-gold wallet-button" onClick={openWallet} aria-haspopup="dialog" aria-label={wallet?.publicKey ? `Wallet ${short(wallet.publicKey)}` : "Connect a wallet"}>
          <PurseIcon /><span>{wallet?.publicKey ? wallet.publicKey.slice(0, 4) : "Wallet"}</span>
        </button>
      </div>
    </header>
  );
}

export function DemoRibbon() {
  return <p className="ribbon"><strong>Demo mode</strong> Pretend gold. Nothing leaves your wallet.</p>;
}
