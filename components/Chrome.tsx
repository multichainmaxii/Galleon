import Link from "next/link";
import { Copy } from "./Copy";
import { SoundToggle } from "./SoundToggle";
import type { Rates } from "@/lib/rates";
import { HOUSE_TOKEN, LINKS } from "@/lib/site";

const XIcon = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78zm-1.08 16.17h1.7L7.4 4.74H5.58z" />
  </svg>
);

/** The house coin's contract address, on one line at any width, one tap to copy. */
export function CaBar() {
  return (
    <div className="ca-bar">
      <span className="ca-coin" aria-hidden="true">
        G
      </span>
      <span className="ca-label">${HOUSE_TOKEN.symbol}</span>
      <Copy className="ca-copy" value={HOUSE_TOKEN.mint} label={HOUSE_TOKEN.mint} />
      <a className="ca-link ca-pump" href={HOUSE_TOKEN.pump} target="_blank" rel="noreferrer">
        pump.fun
      </a>
      <a className="ca-link ca-x" href={HOUSE_TOKEN.x} target="_blank" rel="noreferrer" aria-label="Galleon on X">
        {XIcon}
      </a>
    </div>
  );
}

export function Nav({ rates }: { rates: Rates | null }) {
  return (
    <header className="nav">
      <Link className="brand" href="/" aria-label="Galleon, the Goblin Bank of Solana">
        <span className="brand-coin" aria-hidden="true">
          G
        </span>
        Galleon
      </Link>
      <nav aria-label="Sections">
        <Link href="/#counters">The Bank</Link>
        <Link href="/#exchange">The Exchange</Link>
        <Link href="/#tests">The Eight Tests</Link>
      </nav>
      <div className="nav-end">
        {rates && (
          <span className="rate" title="Galleons to one SOL, at five pounds to the Galleon">
            1 SOL = <b>{rates.galleonsPerSol.toFixed(2)} G</b>
          </span>
        )}
        <SoundToggle />
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <p className="footer-brand">Galleon</p>
        <p className="footer-line">The Goblin Bank of Solana. Count your gold. Catch the fakes.</p>
        <nav aria-label="Links">
          <Link href="/#counters">The Bank</Link>
          <Link href="/#exchange">The Exchange</Link>
          <Link href="/#tests">The Eight Tests</Link>
          <a href={HOUSE_TOKEN.x} target="_blank" rel="noreferrer">
            X
          </a>
          <a href={HOUSE_TOKEN.pump} target="_blank" rel="noreferrer">
            pump.fun
          </a>
          {LINKS.telegram && (
            <a href={LINKS.telegram} target="_blank" rel="noreferrer">
              Telegram
            </a>
          )}
        </nav>
        <p className="small-print">
          Galleon is an independent fan project. It is not affiliated with, endorsed by or connected to any author, publisher or film studio. Nothing
          here is financial advice: the bank reads public figures from Solana, DexScreener and RugCheck at the moment of asking, and they can be
          wrong or out of date. $GALLEON is a memecoin with no promise of value. Never put in gold you cannot afford to lose.
        </p>
      </div>
    </footer>
  );
}
