import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/Notice";
import { ShareBar } from "@/components/ShareBar";
import { Stamp } from "@/components/Stamp";
import { shorten } from "@/lib/address";
import { getAssay } from "@/lib/assay";
import { longDate, money, percent, price, quantity, roman, stampDate } from "@/lib/format";
import { VERDICTS, type Mark } from "@/lib/scoring";

type Props = { params: Promise<{ mint: string }> };

const MARKS: Record<Mark, string> = { sound: "Sound", caution: "Caution", fault: "Fault", noted: "Noted", unknown: "Untested" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { mint } = await params;
  const result = await getAssay(mint);
  if (!result.ok) return { title: "Certificate of assay", robots: { index: false } };
  const { assay } = result;
  const verdict = VERDICTS[assay.verdict];
  const description = `${assay.name} (${assay.symbol}) assayed: ${verdict.stamp}. ${verdict.line} ${assay.score} risk marks of 100.`;
  return {
    title: `${assay.symbol}: ${verdict.stamp}`,
    description,
    robots: { index: false },
    openGraph: { title: `${assay.symbol}: ${verdict.stamp} — Galleon`, description, images: [`/assay/${mint}/card`] },
  };
}

export default async function AssayPage({ params }: Props) {
  const { mint } = await params;
  const result = await getAssay(mint);

  if (!result.ok) {
    switch (result.reason) {
      case "invalid":
        return (
          <Notice eyebrow="Not an address" title="The assayer cannot read this." address={mint}>
            A mint address runs 32 to 44 characters, letters and numbers only.
          </Notice>
        );
      case "is-wallet":
        return (
          <Notice
            eyebrow="Wrong counter"
            title="That is a customer, not a coin."
            address={mint}
            action={{ href: `/vault/${mint}`, label: "Take it to the Counting House" }}
          >
            This address is a wallet. The clerks next door will draw up its statement.
          </Notice>
        );
      case "not-found":
        return (
          <Notice eyebrow="Nothing on the scales" title="No such coin was ever struck." address={mint}>
            There is no account at this address on Solana. Check it was copied whole.
          </Notice>
        );
      case "not-a-mint":
        return (
          <Notice eyebrow="Not a coin" title="This is not a token's mint." address={mint}>
            Something lives at this address, but it is not a token. Look for the mint address, often labelled
            &ldquo;CA&rdquo;.
          </Notice>
        );
      case "rate-limited":
        return (
          <Notice eyebrow="A queue has formed" title="The assay office is full." action={{ href: `/assay/${mint}`, label: "Ask again" }}>
            Too many coins on the scales at once. Give the assayer a moment and ask again.
          </Notice>
        );
      default:
        return (
          <Notice eyebrow="No answer" title="The ledger did not answer." action={{ href: `/assay/${mint}`, label: "Ask again" }}>
            Solana could not be reached just now. Nothing is wrong with the address.
          </Notice>
        );
    }
  }

  const { assay } = result;
  const verdict = VERDICTS[assay.verdict];
  const holders = assay.holders?.slice().sort((a, b) => b.percent - a.percent).slice(0, 10);

  return (
    <div className="wrap page">
      <article className="sheet">
        <header className="sheet-head">
          <p className="caps">Galleon · The Assay Office</p>
          <h1>Certificate of Assay</h1>
          <div className="sheet-meta">
            <span>Assayed {longDate(assay.assayedAt)}</span>
            <span>{assay.programme === "token-2022" ? "Newer pattern (Token-2022)" : "Standard pattern"}</span>
          </div>
        </header>

        <section className="subject">
          <div className="subject-id">
            {assay.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assay.image} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className="blank" aria-hidden="true">
                {assay.symbol.slice(0, 1)}
              </span>
            )}
            <div>
              <h2>{assay.name}</h2>
              {assay.symbol.toLowerCase() !== assay.name.toLowerCase() && <span className="caps dim">{assay.symbol}</span>}
              <a className="mono" href={`https://solscan.io/token/${assay.mint}`} target="_blank" rel="noreferrer">
                {assay.mint}
              </a>
            </div>
          </div>
          <Stamp verdict={assay.verdict} date={stampDate(assay.assayedAt)} />
        </section>

        <section className="finding">
          <div>
            <h3>{verdict.line}</h3>
            <p>{verdict.detail}</p>
            {assay.untested > 0 && (
              <p className="dim">
                <em>
                  {assay.untested} of the eight tests could not be run, so this certificate is incomplete. Read it as
                  the least that is wrong, not the most.
                </em>
              </p>
            )}
          </div>
          <div className="scale" role="img" aria-label={`${assay.score} risk marks out of 100`}>
            <div className="scale-head">
              <span className="caps">Marks against</span>
              <span>
                <b>{assay.score}</b> of 100
              </span>
            </div>
            <div className="scale-bar" style={{ "--at": `${assay.score}%` } as React.CSSProperties}>
              <i />
            </div>
            <div className="scale-legend" aria-hidden="true">
              <span>Goblin-minted</span>
              <span>Tarnished</span>
              <span>Leprechaun gold</span>
            </div>
          </div>
        </section>

        <ol className="tests">
          {assay.tests.map((test, i) => (
            <li key={test.id}>
              <span className="n">{roman(i + 1)}.</span>
              <div>
                <h4>{test.title}</h4>
                <span className="q">{test.question}</span>
              </div>
              <div className="f">
                <b>{test.finding}.</b>
                <p>{test.meaning}</p>
              </div>
              <span className={`mark ${test.mark}`}>{MARKS[test.mark]}</span>
            </li>
          ))}
        </ol>

        <dl className="facts">
          <div>
            <dt>Price</dt>
            <dd>{assay.market ? price(assay.market.priceUsd) : "—"}</dd>
          </div>
          <div>
            <dt>In the pools</dt>
            <dd>{assay.market ? money(assay.market.liquidityUsd) : "—"}</dd>
          </div>
          <div>
            <dt>Stated worth</dt>
            <dd>{assay.market?.marketCapUsd ? money(assay.market.marketCapUsd) : "—"}</dd>
          </div>
          <div>
            <dt>Traded, 24 hrs</dt>
            <dd>{assay.market ? money(assay.market.volume24hUsd) : "—"}</dd>
          </div>
          <div>
            <dt>Coin struck</dt>
            <dd>{quantity(assay.supply)}</dd>
          </div>
        </dl>

        {holders && holders.length > 0 && (
          <>
            <h3 className="sub-head">Register of the largest holders</h3>
            <table className="ledger">
              <thead>
                <tr>
                  <th scope="col">№</th>
                  <th scope="col">Holder</th>
                  <th scope="col">Kind</th>
                  <th scope="col" className="num">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody>
                {holders.map((h, i) => (
                  <tr key={h.account}>
                    <td className="num" style={{ textAlign: "left" }}>
                      {i + 1}
                    </td>
                    <td>
                      <a
                        className="mono"
                        href={`https://solscan.io/account/${h.owner ?? h.account}`}
                        target="_blank"
                        rel="noreferrer"
                        title={h.owner ?? h.account}
                      >
                        {shorten(h.owner ?? h.account, 5)}
                      </a>
                    </td>
                    <td>{h.label ?? (h.programme ? <em>Pool, curve or locker</em> : "Purse")}</td>
                    <td className="num">{percent(h.percent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <div className="notes">
          <p>
            Construction read directly from Solana. Market figures from DexScreener
            {assay.facts.lpLockedPct !== undefined && "; lock record from RugCheck"}
            {assay.holdersSource === "rugcheck" && "; register of holders from RugCheck"}.
          </p>
          <p>
            An assay reads what is on the chain at the moment of asking. It cannot see intent, and it is not advice to
            buy or to sell.
          </p>
        </div>

        <ShareBar
          text={`${assay.symbol === "—" ? assay.name : `$${assay.symbol}`} assayed at the goblin bank: ${verdict.stamp.toUpperCase()}. ${assay.score} marks against, of 100.`}
          path={`/assay/${assay.mint}`}
          card={`/assay/${assay.mint}/card`}
        />
      </article>

      <div className="afterword">
        {assay.market?.url ? (
          <a href={assay.market.url} target="_blank" rel="noreferrer">
            See its market on DexScreener
          </a>
        ) : (
          <span />
        )}
        <Link href="/#assay-office">Assay another coin</Link>
      </div>
    </div>
  );
}
