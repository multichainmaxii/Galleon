import Link from "next/link";
import { Coin } from "./Coin";
import { Copy } from "./Copy";
import { HOUSE_TOKEN, LINKS } from "@/lib/site";
import type { Rates } from "@/lib/rates";

/** The house coin, shown above the rest of the site so the contract is the first thing on the page. */
export function CaBar() {
  return (
    <div className="ca-bar">
      <span className="ca-bar-label">${HOUSE_TOKEN.symbol}</span>
      <Copy className="ca-bar-copy" value={HOUSE_TOKEN.mint} label={HOUSE_TOKEN.mint} />
      <a className="ca-bar-pump" href={HOUSE_TOKEN.pump} target="_blank" rel="noreferrer">
        pump.fun
      </a>
      <a className="ca-bar-x" href={HOUSE_TOKEN.x} target="_blank" rel="noreferrer" aria-label="Galleon on X">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 4h4.2l4.1 5.7L16.8 4H20l-6.3 7.4L20.2 20H16l-4.4-6.1L7.2 20H4l6.6-7.8z" />
        </svg>
        X
      </a>
    </div>
  );
}

/** The header is one gold rule with the links set into it; on the home page it becomes the top edge of the hero's frame. */
export function Nav({ rates }: { rates: Rates | null }) {
  return (
    <header className="nav">
      <i className="rule end" />
      <nav aria-label="Main" style={{ display: "contents" }}>
        <Link className="nav-links" href="/#counters">
          The Bank
        </Link>
        <i className="rule inner" />
        <Link className="nav-links" href="/#rates">
          The Exchange
        </Link>
      </nav>
      <i className="rule" />
      <Link href="/" className="brand" aria-label="Galleon, home">
        <Coin />
        <span>Galleon</span>
      </Link>
      <i className="rule" />
      <Link className="nav-links" href="/#tests">
        The Eight Tests
      </Link>
      <i className="rule inner" />
      <span className="nav-rate">
        <i className="pulse" />
        {rates ? <>1 SOL = {rates.galleonsPerSol.toFixed(2)} G</> : <>Rates unavailable</>}
      </span>
      <i className="rule end" />
    </header>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div>
          <h4>The small print</h4>
          <p>
            Galleon is an independent fan project. It is not affiliated with, endorsed by or connected to any book,
            film, studio or bank, goblin-run or otherwise.
          </p>
          <p>
            Nothing here is financial advice. An assay reads what is on chain at the moment of asking; it cannot see
            intent, and sound construction is no promise of value.
          </p>
        </div>
        <div>
          <h4>Sources</h4>
          <p>
            Balances and coin construction are read directly from Solana. Prices and pool depth come from DexScreener
            and CoinGecko; liquidity-lock records from RugCheck.
          </p>
        </div>
        <nav aria-label="Footer">
          <h4>The bank</h4>
          <Link href="/#enter">Open a vault</Link>
          <Link href="/#enter">Assay a coin</Link>
          <Link href="/#rates">The exchange</Link>
          {LINKS.x && (
            <a href={LINKS.x} target="_blank" rel="noreferrer">
              X
            </a>
          )}
          {LINKS.telegram && (
            <a href={LINKS.telegram} target="_blank" rel="noreferrer">
              Telegram
            </a>
          )}
        </nav>
      </div>
      <div className="colossus" aria-hidden="true">
        Galleon
      </div>
    </footer>
  );
}
