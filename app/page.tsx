import Link from "next/link";
import { Coin } from "@/components/Coin";
import { ExchangeCounter } from "@/components/ExchangeCounter";
import { Band, Rosette } from "@/components/Guilloche";
import { LookupForm } from "@/components/LookupForm";
import { GBP_PER_GALLEON, KNUTS_PER_GALLEON, KNUTS_PER_SICKLE, SICKLES_PER_GALLEON } from "@/lib/currency";
import { roman } from "@/lib/format";
import { getRates } from "@/lib/rates";

export const revalidate = 60;

const TESTS = [
  ["The Mint", "Whether more coin can be struck after you have bought yours."],
  ["The Freeze", "Whether anyone holds a key that can freeze coins in your purse."],
  ["Enchantments", "Levies, hooks and delegates worked into the coin itself."],
  ["The Stamp", "Whether the name and face can be changed after the fact."],
  ["The Hoard", "How much sits in a few purses, with pools and lockers set aside."],
  ["The Float", "Whether the market is deep enough to sell into at all."],
  ["The Lock", "Whether the pool's backing can be carried off in the night."],
  ["The Age", "How long it has circulated. Most false coin is gone within days."],
];

const EXAMPLES = [
  ["BONK", "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"],
  ["USDC", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"],
];

export default async function Home() {
  const rates = await getRates();

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <p className="eyebrow caps">The Goblin Bank of Solana</p>
            <h1>
              Gold, properly <em>accounted for.</em>
            </h1>
            <p className="lede">
              A counting house and an assay office. Learn what your wallet is worth in Galleons, Sickles and Knuts, and
              whether the coin you were offered last night will still be there in the morning.
            </p>
            <div className="actions">
              <a className="button" href="#counting-house">
                Open your vault
              </a>
              <a className="button ghost" href="#assay-office">
                Assay a coin
              </a>
            </div>
          </div>
          <div className="hero-art">
            <Rosette className="rosette" />
            <Coin className="coin" />
          </div>
        </div>
      </section>

      <Band id="band-a" />

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <p className="caps gold">Two counters</p>
            <h2>State your business.</h2>
            <p>Both are free, need no wallet connection and ask for nothing but a public address.</p>
          </div>
          <div className="counters">
            <article className="counter" id="counting-house">
              <span className="numeral" aria-hidden="true">
                I
              </span>
              <p className="caps gold">Counter the first</p>
              <h3>The Counting House</h3>
              <p>
                Present any Solana wallet. The clerks will weigh every holding, price it at to-day&rsquo;s rate and draw
                up a statement of account in proper money.
              </p>
              <LookupForm
                kind="vault"
                label="Wallet address"
                placeholder="Wallet address"
                action="Draw up statement"
                waiting="Counting…"
              />
              <p className="examples">Nothing is connected, signed or stored. The clerks only read.</p>
            </article>
            <article className="counter" id="assay-office">
              <span className="numeral" aria-hidden="true">
                II
              </span>
              <p className="caps gold">Counter the second</p>
              <h3>The Assay Office</h3>
              <p>
                Present any token&rsquo;s mint address. The assayer will put it to eight tests and stamp it
                goblin-minted, tarnished, or leprechaun gold.
              </p>
              <LookupForm
                kind="assay"
                label="Token mint address"
                placeholder="Token mint address"
                action="Assay this coin"
                waiting="Testing…"
              />
              <p className="examples">
                Or watch it done on a familiar coin:{" "}
                {EXAMPLES.map(([name, mint], i) => (
                  <span key={mint}>
                    {i > 0 && ", "}
                    <Link href={`/assay/${mint}`}>{name}</Link>
                  </span>
                ))}
                .
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="section" id="rates">
        <div className="wrap">
          <div className="sheet">
            <div className="rates">
              <div>
                <p className="caps dim">Rates of exchange</p>
                <h3>The table, unchanged in living memory</h3>
                <table className="tariff">
                  <tbody>
                    <tr>
                      <td>Sickles to the Galleon</td>
                      <td>{SICKLES_PER_GALLEON}</td>
                    </tr>
                    <tr>
                      <td>Knuts to the Sickle</td>
                      <td>{KNUTS_PER_SICKLE}</td>
                    </tr>
                    <tr>
                      <td>Knuts to the Galleon</td>
                      <td>{KNUTS_PER_GALLEON}</td>
                    </tr>
                    <tr>
                      <td>Pounds sterling to the Galleon</td>
                      <td>£{GBP_PER_GALLEON}, by tradition</td>
                    </tr>
                    {rates && (
                      <tr>
                        <td>Galleons to one SOL, to-day</td>
                        <td>{rates.galleonsPerSol.toFixed(2)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div>
                <p className="caps dim">The exchange counter</p>
                <h3>Convert a sum</h3>
                {rates ? (
                  <ExchangeCounter rates={rates} />
                ) : (
                  <p className="dim">
                    <em>The exchange board is dark; no price could be had for SOL just now. Try again shortly.</em>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <p className="caps gold">The assayer&rsquo;s method</p>
            <h2>Eight tests, and what each is for.</h2>
            <p>
              Leprechaun gold looks exactly like the real thing until it is gone. These are the places where the
              difference shows.
            </p>
          </div>
          <ul className="tests-grid">
            {TESTS.map(([title, body], i) => (
              <li key={title}>
                <span className="n">{roman(i + 1)}.</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
