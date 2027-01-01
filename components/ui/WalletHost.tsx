"use client";
/**
 * Everything that touches wallet code. Loaded only when somebody asks for a wallet, or used one here before.
 * The page never sees a key: the wallet signs and sends, and this file only passes the request along.
 */
import { useEffect, useMemo, useState } from "react";
import { WalletReadyState, type WalletError } from "@solana/wallet-adapter-base";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { ConnectionProvider, useConnection, useWallet, WalletProvider } from "@solana/wallet-adapter-react";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { clusterApiUrl } from "@solana/web3.js";
import { LIVE } from "@/lib/site";
import { Dialog } from "./Dialog";
import { copyText, short } from "./format";
import { CopyIcon, TickIcon } from "./Icons";
import { setUi, toast, useUi } from "./ui";

const inApp = (host: string, path: string) => () => {
  const here = encodeURIComponent(window.location.href), from = encodeURIComponent(window.location.origin);
  return `https://${host}/${path}/${here}?ref=${from}`;
};
/** Links that reopen this page inside a wallet's own browser. */
const IN_APP = [
  { name: "Phantom", href: inApp("phantom.app", "ul/browse") },
  { name: "Solflare", href: inApp("solflare.com", "ul/v1/browse") },
  { name: "Backpack", href: inApp("backpack.app", "ul/v1/browse") },
];

function Bridge() {
  const { publicKey, sendTransaction } = useWallet(), { connection } = useConnection(), key = publicKey?.toBase58() ?? null;
  useEffect(() => {
    setUi({ wallet: key ? { publicKey: key, sendTransaction: (tx) => sendTransaction(tx, connection) } : null });
  }, [key, sendTransaction, connection]);
  useEffect(() => () => setUi({ wallet: null }), []);
  return null;
}

function Modal() {
  const { wallets, wallet, select, connecting, connected, publicKey, disconnect } = useWallet();
  const [copied, setCopied] = useState(false), phone = useMemo(() => matchMedia("(pointer: coarse)").matches, []);
  const close = () => setUi({ walletOpen: false }), key = publicKey?.toBase58();
  const usable = (s: WalletReadyState) => s === WalletReadyState.Installed || s === WalletReadyState.Loadable;
  const list = wallets.filter((w) => w.readyState !== WalletReadyState.Unsupported).sort((a, b) => Number(b.readyState === WalletReadyState.Installed) - Number(a.readyState === WalletReadyState.Installed));
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (!asked || !connected || !key) return;
    toast(`Welcome, ${short(key)}. The Row knows you now.`);
    setUi({ walletOpen: false });
  }, [asked, connected, key]);

  return (
    <Dialog label="Your wallet" onClose={close}>
      <div className="wallets">
        <header><h2>{key ? "Your wallet" : "Bring your wallet"}</h2><button type="button" className="btn panel-close" onClick={close} data-first>Close</button></header>
        {key ? <>
          <p className="wallet-key"><code>{key}</code></p>
          <div className="wallet-actions">
            <button type="button" className="btn btn-gold" onClick={() => void copyText(key).then(setCopied)}>{copied ? <TickIcon /> : <CopyIcon />}{copied ? "Copied" : "Copy address"}</button>
            <button type="button" className="btn" onClick={() => void disconnect().catch(() => {}).then(close)}>Disconnect</button>
          </div>
        </> : <>
          <p>{LIVE ? "Connecting only shows us your public address. Every burn asks you again, twice." : "Optional in demo mode. Connecting only shows us your public address, so your wizard gets its own name."}</p>
          <ul>{list.map((w) => (
            <li key={w.adapter.name}>
              {usable(w.readyState)
                ? <button type="button" disabled={connecting} aria-busy={connecting && wallet?.adapter.name === w.adapter.name} onClick={() => { setAsked(true); select(w.adapter.name); }}><img src={w.adapter.icon} alt="" width={36} height={36} /><strong>{w.adapter.name}</strong><span>{connecting && wallet?.adapter.name === w.adapter.name ? "Knocking\u2026" : w.readyState === WalletReadyState.Installed ? "Ready" : "Open"}</span></button>
                : <a href={w.adapter.url} target="_blank" rel="noreferrer"><img src={w.adapter.icon} alt="" width={36} height={36} /><strong>{w.adapter.name}</strong><span>Get it</span></a>}
            </li>
          ))}</ul>
          {phone && <div className="wallet-phone"><p><strong>On a phone?</strong> Open the Row inside your wallet&rsquo;s own browser:</p><div>{IN_APP.map((w) => <a key={w.name} className="btn btn-small" href={w.href()}>{w.name}</a>)}</div></div>}
          <button type="button" className="btn btn-gold btn-wide" onClick={close}>Carry on as a guest</button>
          <p className="fine">Nobody on the Row will ever ask for your recovery phrase.</p>
        </>}
      </div>
    </Dialog>
  );
}

export default function WalletHost() {
  const open = useUi((u) => u.walletOpen), endpoint = useMemo(() => clusterApiUrl("mainnet-beta"), []);
  // Backpack and other wallet-standard wallets announce themselves and are added by the provider.
  const wallets = useMemo(() => [new PhantomWalletAdapter(), new SolflareWalletAdapter()], []);
  const failed = (e: WalletError) => {
    if (/NotReady/.test(e.name)) return toast("That wallet is not installed in this browser.");
    toast(/reject|denied|closed/i.test(`${e.name} ${e.message}`) ? "No harm done. Your wallet stayed shut." : "The wallet did not answer. Unlock it and try again.");
  };
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect onError={failed}><Bridge />{open && <Modal />}</WalletProvider>
    </ConnectionProvider>
  );
}
