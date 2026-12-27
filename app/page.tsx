import { Coin } from "@/components/Coin";
import { CoinScene } from "@/components/CoinScene";
import { Converter } from "@/components/Converter";
import { TestIcons } from "@/components/Icons";
import { Omnibox } from "@/components/Omnibox";
import { GBP_PER_GALLEON, KNUTS_PER_GALLEON, KNUTS_PER_SICKLE, purseFromGbp, SICKLES_PER_GALLEON, STANDINGS } from "@/lib/currency";
import { getRates } from "@/lib/rates";

export const revalidate = 60;

const TESTS: [string, string, string][] = [
  ["mint", "The Mint", "Can more coin be struck after you have bought yours?"],
  ["freeze", "The Freeze", "Does anyone hold a key that freezes coins in your purse?"],
  ["enchantments", "Enchantments", "Levies, hooks and delegates worked into the coin itself."],
  ["stamp", "The Stamp", "Can the name and face be changed after the fact?"],
  ["hoard", "The Hoard", "How much sits in a few purses, with pools and lockers set aside."],
  ["float", "The Float", "Is the market deep enough to sell into at all?"],
  ["lock", "The Lock", "Can the pool's backing be carried off in the night?"],
  ["age", "The Age", "How long has it circulated? Most false coin is gone in days."],
];

const compact = (n: number) => (n >= 1000 ? `${n / 1000}k` : String(n));

export default async function Home() {
  const rates = await getRates();
  const sol = rates ? purseFromGbp(rates.solGbp) : null;

  const ticker = [
    sol && (
      <>
        1 SOL <i>◆</i> <b className="gold-text">{sol.galleons} Galleons</b> {sol.sickles} Sickles {sol.knuts} Knuts
      </>
    ),
    <>
      1 Galleon <i>◆</i> <b className="gold-text">{SICKLES_PER_GALLEON} Sickles</b>
    </>,
    <>
      1 Sickle <i>◆</i> <b className="gold-text">{KNUTS_PER_SICKLE} Knuts</b>
    </>,
    <>
      1 Galleon <i>◆</i> <b className="gold-text">{KNUTS_PER_GALLEON} Knuts</b>
    </>,
    <>
      The peg <i>◆</i> <b className="gold-text">£{GBP_PER_GALLEON} to the Galleon</b>
    </>,
    <>
      Goblin-minted <i>◆</i> Tarnished <i>◆</i> Leprechaun gold
    </>,
  ].filter(Boolean);

  return (
    <>
      <section className="hero">
        <CoinScene fallback={<Coin />} />
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <p className="live">
              <i className="pulse" />
              The Goblin Bank of Solana
              {sol && (
                <span className="live-rate">
                  {" · "}
                  <b>
                    1 SOL = {sol.galleons} G {sol.sickles} S {sol.knuts} K
                  </b>
                </span>
              )}
            </p>
            <h1>
              <span className="line">
                <span style={{ "--i": 0 } as React.CSSProperties}>Count your gold.</span>
              </span>
              <span className="line">
                <span style={{ "--i": 1 } as React.CSSProperties}>
                  <em className="gold-text">Catch the fakes.</em>
                </span>
              </span>
            </h1>
            <p className="hero-sub">
              Paste a wallet to see its worth in Galleons, Sickles and Knuts. Paste a token to learn whether it is
              goblin-minted, or leprechaun gold that will be gone by morning.
            </p>
            <Omnibox id="enter" />
            <dl className="hero-stats">
              <div>
                <dt>tests on every coin</dt>
                <dd>8</dd>
              </div>
              <div>
                <dt>Knuts to the Galleon</dt>
                <dd>{KNUTS_PER_GALLEON}</dd>
              </div>
              <div>
                <dt>wallet connections</dt>
                <dd>0</dd>
              </div>
            </dl>
          </div>
        </div>
        <span className="scroll-cue" aria-hidden="true" />
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[0, 1].map((copy) => (
            <div key={copy}>
              {[...ticker, ...ticker].map((item, i) => (
                <span key={i}>{item}</span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section className="section" id="counters">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <p className="kicker">Two counters</p>
            <h2>
              One bank. <em className="gold-text">Two questions.</em>
            </h2>
            <p>How much do I have, and is this thing real? Both answered from a public address, with nothing connected or signed.</p>
          </div>

          <div className="bento">
            <article className="card feature span-7" data-reveal>
              <span className="num">01 / The Counting House</span>
              <h3>Your wallet, in proper money</h3>
              <p>
                Every holding weighed, priced at the live rate and set out in Galleons, Sickles and Knuts. Dust with no
                real market is left out, so the total is what you could actually spend.
              </p>
              <div className="visual">
                <ul className="ladder" aria-label="Standings at the bank">
                  {STANDINGS.map((s) => (
                    <li key={s.title}>
                      {s.title}
                      <small>{s.from === 0 ? "0" : `${compact(s.from)}+`} G</small>
                    </li>
                  ))}
                </ul>
              </div>
            </article>

            <article className="card feature span-5" data-reveal style={{ "--i": 1 } as React.CSSProperties}>
              <span className="num">02 / The Assay Office</span>
              <h3>Real gold, or gone by morning</h3>
              <p>Eight tests on any token, a score out of 100, and one of three stamps.</p>
              <div className="visual">
                <ul className="verdicts">
                  <li className="tone-sound">
                    Goblin-minted <small>under 20 marks</small>
                  </li>
                  <li className="tone-caution">
                    Tarnished <small>20 to 49</small>
                  </li>
                  <li className="tone-fault">
                    Leprechaun gold <small>50 and over</small>
                  </li>
                </ul>
              </div>
            </article>

            <article className="card feature span-5" id="rates" data-reveal>
              <span className="num">03 / The Exchange</span>
              <h3>Convert a sum</h3>
              {rates ? <Converter rates={rates} /> : <p>No price could be had for SOL just now. Try again shortly.</p>}
            </article>

            <article className="card feature span-7" data-reveal style={{ "--i": 1 } as React.CSSProperties}>
              <span className="num">04 / The Table</span>
              <h3>Rates unchanged in living memory</h3>
              <p>
                Seventeen and twenty-nine are both prime, which is exactly as awkward as it sounds. The Galleon is pegged
                at £{GBP_PER_GALLEON}; everything else follows from the day&rsquo;s price of SOL.
              </p>
              <dl className="rates">
                <div>
                  <dt>Sickles to the Galleon</dt>
                  <dd className="gold-text">{SICKLES_PER_GALLEON}</dd>
                </div>
                <div>
                  <dt>Knuts to the Sickle</dt>
                  <dd className="gold-text">{KNUTS_PER_SICKLE}</dd>
                </div>
                <div>
                  <dt>Knuts to the Galleon</dt>
                  <dd className="gold-text">{KNUTS_PER_GALLEON}</dd>
                </div>
              </dl>
            </article>
          </div>
        </div>
      </section>

      <section className="section" id="tests">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <p className="kicker">The assayer&rsquo;s method</p>
            <h2>
              Eight tests. <em className="gold-text">No mercy.</em>
            </h2>
            <p>Leprechaun gold looks exactly like the real thing until it is gone. These are the places where the difference shows.</p>
          </div>
          <ul className="tests-grid">
            {TESTS.map(([icon, title, body], i) => (
              <li key={title} className="card test" data-reveal style={{ "--i": i % 4 } as React.CSSProperties}>
                <span className="n">{String(i + 1).padStart(2, "0")}</span>
                <span className="icon">{TestIcons[icon]}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section">
        <span className="glow" aria-hidden="true" />
        <div className="wrap finale" data-reveal>
          <p className="kicker">The doors are open</p>
          <h2>
            Bring it to <em className="gold-text">the goblins.</em>
          </h2>
          <Omnibox />
        </div>
      </section>
    </>
  );
}
