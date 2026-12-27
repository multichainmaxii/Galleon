import Link from "next/link";
import { Coin } from "./Coin";
import { purseFromGbp } from "@/lib/currency";
import type { Rates } from "@/lib/rates";

export function Masthead({ rates }: { rates: Rates | null }) {
  const sol = rates ? purseFromGbp(rates.solGbp) : null;
  return (
    <>
      <div className="board">
        <div className="wrap caps">
          <span className="est">Est. mmxxvi · Solana</span>
          <span className="rate">
            {sol ? (
              <>
                To-day&rsquo;s rate · 1 SOL = <b>{sol.galleons} G</b> · <b>{sol.sickles} S</b> · <b>{sol.knuts} K</b>
              </>
            ) : (
              <>The exchange board is dark</>
            )}
          </span>
        </div>
      </div>
      <header className="masthead">
        <div className="wrap">
          <Link href="/" className="wordmark" aria-label="Galleon, home">
            <Coin plain />
            <span>
              Galleon
              <small>The Goblin Bank of Solana</small>
            </span>
          </Link>
          <nav className="nav" aria-label="Main">
            <Link href="/#counting-house">Counting House</Link>
            <Link href="/#assay-office">Assay Office</Link>
            <Link href="/#rates" className="optional">
              Rates
            </Link>
          </nav>
        </div>
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div>
          <span className="caps">The small print</span>
          <p>
            Galleon is an independent project. It is not affiliated with, endorsed by or connected to any book, film,
            studio or bank, goblin-run or otherwise.
          </p>
          <p>
            Nothing here is financial advice. An assay reads what is on the chain at the moment of asking; it cannot see
            intent, and sound construction is no promise of value.
          </p>
        </div>
        <div>
          <span className="caps">Sources</span>
          <p>
            Balances and coin construction are read directly from Solana. Prices and pool depth come from DexScreener
            and CoinGecko; liquidity-lock records from RugCheck.
          </p>
        </div>
      </div>
    </footer>
  );
}
