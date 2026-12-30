import { Bottle, StandingBadge } from "@/components/Badges";
import { Converter } from "@/components/Converter";
import { Hero } from "@/components/Hero";
import { Omnibox } from "@/components/Omnibox";
import { Ticker } from "@/components/Ticker";
import { KNUTS_PER_GALLEON, KNUTS_PER_SICKLE, SICKLES_PER_GALLEON, STANDINGS } from "@/lib/currency";
import { getRates } from "@/lib/rates";
import { headlines } from "@/lib/recent";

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
const POTIONS = ["#22d67a", "#58b8ff", "#b79cff", "#ffc93c", "#ff6fb5", "#7af0b0", "#ff8a66", "#6d3be0"];
const VERDICTS: [string, string, string, string][] = [
  ["goblin-minted", "Goblin-Minted", "Under 20 marks", "Sound coin. It rings true on the counter."],
  ["tarnished", "Tarnished", "20 to 49 marks", "Real enough, with marks you should read first."],
  ["leprechaun-gold", "Leprechaun Gold", "50 marks and over", "Glitters tonight. Gone by morning."],
];

export default async function Home() {
  const rates = await getRates();
  const standing = [
    ...(rates ? [`1 SOL fetches ${rates.galleonsPerSol.toFixed(2)} Galleons at today's rate`] : []),
    `${SICKLES_PER_GALLEON} Sickles to the Galleon`,
    `${KNUTS_PER_SICKLE} Knuts to the Sickle`,
    `${KNUTS_PER_GALLEON} Knuts to the Galleon`,
    "Goblins confirm: the gold is still shiny",
    "Dragon found asleep on the job, again",
  ];

  return (
    <>
      <section className="hero">
        <Hero />
        <div className="hero-title">
          <h1>Galleon</h1>
          <p className="hero-sub">The Goblin Bank of Solana</p>
        </div>
        <div className="wrap hero-search">
          <Omnibox id="enter" />
          <p className="tagline">Count your gold. Catch the fakes.</p>
        </div>
      </section>

      <Ticker first={headlines()} standing={standing} />

      <section className="wrap section" id="counters">
        <h2 className="title">Two counters. One very rich bank.</h2>
        <div className="duo">
          <article className="card pop counter-card mint">
            <p className="kicker">For wallets</p>
            <h3>The Counting House</h3>
            <p>
              Paste any Solana wallet. A bottomless purse pours the lot onto the big scale, every coin reckoned in Galleons, Sickles and Knuts, and
              the Sorting Hat shouts your standing for the whole hall to hear.
            </p>
            <ol className="ladder">
              {STANDINGS.map((s, i) => (
                <li key={s.title}>
                  <StandingBadge index={i} />
                  <b>{s.title}</b>
                  <span>{s.from === 0 ? "a fresh vault" : `from ${s.from.toLocaleString("en-GB")} G`}</span>
                </li>
              ))}
            </ol>
          </article>
          <article className="card pop counter-card lilac">
            <p className="kicker">For tokens</p>
            <h3>The Assay Office</h3>
            <p>
              Paste any token. Into the cauldron it goes. Eight potions test it for the marks of leprechaun gold, and then the big stamp comes down.
            </p>
            <ul className="stamps">
              {VERDICTS.map(([key, word, range, line]) => (
                <li key={key} className={key}>
                  <b className="stamp">{word}</b>
                  <span>
                    <i>{range}</i>
                    {line}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      <section className="wrap section" id="exchange">
        <h2 className="title">The Exchange</h2>
        <p className="lede">Muggles check charts in dollars. Wizards count their fortune in Galleons. Type a sum and pull the lever.</p>
        {rates ? (
          <Converter rates={rates} />
        ) : (
          <p className="card">The exchange board is dark for a moment. The goblins are fetching a fresh price for SOL.</p>
        )}
        <ul className="rates">
          <li className="gold">
            <b>{SICKLES_PER_GALLEON}</b>
            <span>Sickles to the Galleon</span>
          </li>
          <li className="silver">
            <b>{KNUTS_PER_SICKLE}</b>
            <span>Knuts to the Sickle</span>
          </li>
          <li className="bronze">
            <b>{KNUTS_PER_GALLEON}</b>
            <span>Knuts to the Galleon</span>
          </li>
        </ul>
        <p className="fine">One Galleon is reckoned at five pounds sterling. The price of SOL is fetched fresh every minute.</p>
      </section>

      <section className="wrap section" id="tests">
        <h2 className="title">The Eight Tests</h2>
        <p className="lede">Every token gets the full shelf. Each potion asks one question, and each bad answer adds marks against.</p>
        <ol className="tests">
          {TESTS.map(([id, title, body], i) => (
            <li key={id} className="card pop test">
              <Bottle shape={i} colour={POTIONS[i]} />
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap section finale">
        <h2 className="title">Your vault is waiting.</h2>
        <p className="lede">The goblins have the scale polished and the cauldron hot.</p>
        <Omnibox id="enter-again" />
      </section>
    </>
  );
}
