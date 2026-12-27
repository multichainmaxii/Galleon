import { VaultScene } from "@/components/VaultScene";
import { Converter } from "@/components/Converter";
import { TestIcons } from "@/components/Icons";
import { Doodles, Flourish, Shield } from "@/components/Ornaments";
import { Ink, Painting } from "@/components/Painting";
import { Omnibox } from "@/components/Omnibox";
import { GBP_PER_GALLEON, KNUTS_PER_GALLEON, KNUTS_PER_SICKLE, purseFromGbp, SICKLES_PER_GALLEON, STANDINGS } from "@/lib/currency";
import { roman } from "@/lib/format";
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

const reach = (n: number) => (n === 0 ? "nothing at all" : n === 1 ? "a single Galleon" : `${n.toLocaleString("en-GB")} & over`);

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
        <VaultScene fallback={null} />
        <div className="hero-frame" aria-hidden="true" />
        <div className="wrap hero-inner">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hero-crest" src="/art/crest.webp" alt="" width={440} height={356} fetchPriority="high" decoding="async" />
          <h1 className="wordmark">Galleon</h1>
          <p className="wordmark-sub" style={{ "--i": 1 } as React.CSSProperties}>
            The Goblin Bank of Solana
          </p>
          <p className="hero-tag" style={{ "--i": 2 } as React.CSSProperties}>
            Count your gold. <em>Catch the fakes.</em>
          </p>
          <p className="hero-sub" style={{ "--i": 2 } as React.CSSProperties}>
            Any wallet, weighed out in Galleons, Sickles and Knuts. Any token, tested for leprechaun gold.
          </p>
          <div style={{ "--i": 3, width: "100%", display: "grid", justifyItems: "center" } as React.CSSProperties}>
            <Omnibox id="enter" />
          </div>
        </div>
        {sol && (
          <p className="hero-foot">
            <i />
            <span>
              One SOL buys <b>{sol.galleons} Galleons</b>, {sol.sickles} Sickles &amp; {sol.knuts} Knuts
            </span>
            <i />
          </p>
        )}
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
              One bank. <span className="gold-text">Two questions.</span>
            </h2>
            <p>How much do I have, and is this thing real? Both answered from nothing more than a public address.</p>
            <Flourish />
          </div>

          <div className="desk" data-reveal>
            <div className="book">
              <article className="leaf left">
                <h3>
                  The Counting House <small>{"{your wallet}"}</small>
                </h3>
                <p className="hand">
                  every holding weighed, priced at the day&rsquo;s rate &amp; set out in Galleons, Sickles and Knuts. dust with
                  no real market is left on the floor.
                </p>
                <ul aria-label="Standings at the bank">
                  {STANDINGS.map((s) => (
                    <li key={s.title}>
                      {Doodles.dot}
                      <span>
                        {s.title} <small>{`{${reach(s.from)}}`}</small>
                      </span>
                    </li>
                  ))}
                </ul>
                <Ink name="k-coins" className="d-coins" />
                <Ink name="s-dragon-guarded" className="d-dragon" />
                <Ink name="k-key" className="d-key" />
              </article>
              <article className="leaf right">
                <h3>
                  The Assay Office <small>{"{any token}"}</small>
                </h3>
                <p className="hand">eight tests, a score out of a hundred &amp; one of three seals pressed in wax:</p>
                <ul>
                  <li>
                    <i className="wax sound" />
                    <span>
                      Goblin-minted <small>{"{under 20 marks}"}</small>
                    </span>
                  </li>
                  <li>
                    <i className="wax caution" />
                    <span>
                      Tarnished <small>{"{20 to 49}"}</small>
                    </span>
                  </li>
                  <li>
                    <i className="wax fault" />
                    <span>
                      Leprechaun gold <small>{"{50 & over}"}</small>
                    </span>
                  </li>
                </ul>
                <p className="hand" style={{ marginTop: "1.4rem", maxWidth: "none" }}>
                  it looks exactly like the real thing
                  <br />
                  &mdash; until morning.
                </p>
                <Ink name="k-scales" className="d-scales" />
                <Ink name="k-eye" className="d-eye" />
                <Ink name="k-serpent" className="d-serpent" />
                <Ink name="k-potion" className="d-potion" />
              </article>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="rates">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <p className="kicker">The exchange</p>
            <h2>
              Rates unchanged <span className="gold-text">in living memory.</span>
            </h2>
            <p>
              Seventeen and twenty-nine are both prime, which is exactly as awkward as it sounds. The Galleon is pegged at
              £{GBP_PER_GALLEON}; the rest follows from the day&rsquo;s price of SOL.
            </p>
          </div>
          <div className="exchange">
            <article className="card crested" data-reveal>
              <span className="plaque">Convert a sum</span>
              {rates ? <Converter rates={rates} /> : <p>No price could be had for SOL just now. Try again shortly.</p>}
            </article>
            <article className="card crested" data-reveal style={{ "--i": 1 } as React.CSSProperties}>
              <span className="plaque">The table of rates</span>
              <div className="shields">
                <Shield metal="gold" figure={String(SICKLES_PER_GALLEON)} label="Sickles to the Galleon" />
                <Shield metal="silver" figure={String(KNUTS_PER_SICKLE)} label="Knuts to the Sickle" />
                <Shield metal="bronze" figure={String(KNUTS_PER_GALLEON)} label="Knuts to the Galleon" />
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section" id="tests">
        <div className="wrap">
          <div className="teller-head" data-reveal>
            <figure className="portrait framed">
              <Painting name="goblin" still />
              <figcaption>The Head Teller</figcaption>
            </figure>
            <div>
              <p className="kicker">The assayer&rsquo;s method</p>
              <h2>
                Eight tests. <span className="gold-text">No mercy.</span>
              </h2>
              <p>
                Leprechaun gold looks exactly like the real thing until it is gone. These are the places where the difference
                shows, and he has been looking at them for longer than you have been alive.
              </p>
              <Flourish />
            </div>
          </div>
          <ul className="tests-grid">
            {TESTS.map(([icon, title, body], i) => (
              <li key={title} className="card test" data-reveal style={{ "--i": i % 4 } as React.CSSProperties}>
                <span className="n">{roman(i + 1)}</span>
                <span className="icon">{TestIcons[icon]}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="finale-section">
        <Painting name="bank" />
        <div className="wrap finale" data-reveal>
          <p className="kicker">The doors are open</p>
          <h2>
            Bring it to <span className="gold-text">the goblins.</span>
          </h2>
          <p>A wallet to be counted or a coin to be tested. Either way, somebody down there already knows the answer.</p>
          <Omnibox />
        </div>
      </section>
    </>
  );
}
