import type { Metadata } from "next";
import "./bench.css";
import { Arrived } from "@/components/Arrived";
import { AssayBench } from "@/components/AssayBench";
import { Copy } from "@/components/Copy";
import { MarkIcons } from "@/components/Icons";
import { Notice } from "@/components/Notice";
import { Painting } from "@/components/Painting";
import { Teller } from "@/components/Teller";
import { ShareActions } from "@/components/ShareActions";
import { shorten } from "@/lib/address";
import { getAssay } from "@/lib/assay";
import { money, percent, price, quantity } from "@/lib/format";
import { VERDICTS, type Mark } from "@/lib/scoring";
import { assayRemark } from "@/lib/teller";

type Props = { params: Promise<{ mint: string }> };

const MARKS: Record<Mark, string> = { sound: "Sound", caution: "Caution", fault: "Fault", noted: "Noted", unknown: "Untested" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { mint } = await params;
  const result = await getAssay(mint);
  if (!result.ok) return { title: "The Assay Office", robots: { index: false } };
  const { assay } = result;
  const verdict = VERDICTS[assay.verdict];
  const description = `${assay.name} (${assay.symbol}) assayed: ${verdict.stamp}. ${verdict.line} ${assay.score} marks against, of 100.`;
  return {
    title: `${assay.symbol}: ${verdict.stamp}`,
    description,
    robots: { index: false },
    openGraph: { title: `${assay.symbol}: ${verdict.stamp} — Galleon`, description, images: [`/assay/${mint}/card`] },
  };
}

export default async function AssayPage({ params }: Props) {
  const { mint } = await params;
  return (
    <>
      <Arrived id={mint} />
      <Certificate mint={mint} />
    </>
  );
}

async function Certificate({ mint }: { mint: string }) {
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
          <Notice eyebrow="Wrong counter" title="That is a customer, not a coin." address={mint} action={{ href: `/vault/${mint}`, label: "Take it to the Counting House" }}>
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
            Something lives at this address, but it is not a token. Look for the mint address, often labelled &ldquo;CA&rdquo;.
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
  const widest = holders?.[0]?.percent || 1;
  const showSymbol = assay.symbol !== "—" && assay.symbol.toLowerCase() !== assay.name.toLowerCase();

  return (
    <div className="wrap result">
      <header className="result-top">
        <div className="subject">
          {assay.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="token-img" src={assay.image} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="token-img" aria-hidden="true">
              {assay.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <div>
            <h1>{assay.name}</h1>
            <span className="sym">
              {showSymbol && `$${assay.symbol} · `}
              {assay.programme === "token-2022" ? "Token-2022" : "SPL token"}
            </span>
          </div>
        </div>
        <Copy value={assay.mint} label={shorten(assay.mint, 5)} />
      </header>

      <section className={`card crested verdict ${assay.verdict}`} aria-label="Verdict">
        <div className="scene-art" aria-hidden="true">
          <Painting name={`v-${assay.verdict}`} />
        </div>
        <AssayBench
          image={assay.image ?? null}
          name={assay.name}
          score={assay.score}
          slots={assay.tests.map((test) => ({ id: test.id, title: test.title, mark: test.mark, label: MARKS[test.mark], marks: test.marks }))}
        >
        <div className="verdict-text">
          <p className="kicker">The Assay Office finds</p>
          <p className="verdict-word">{verdict.stamp}</p>
          <p className="verdict-line">{verdict.line}</p>
          <p className="verdict-detail">{verdict.detail}</p>
          {assay.untested > 0 && (
            <p className="incomplete">
              {assay.untested} of the eight tests could not be run. Read this as the least that is wrong, not the most.
            </p>
          )}
          </div>
        </AssayBench>
      </section>

      <Teller remark={assayRemark(assay)} />

      <ol className="checks" aria-label="The eight tests">
        {assay.tests.map((test, i) => (
          <li key={test.id} id={`test-${test.id}`} className={`card check ${test.mark}`} data-reveal style={{ "--i": i % 2 } as React.CSSProperties}>
            <span className="status">{MarkIcons[test.mark]}</span>
            <div className="check-head">
              <h3>{test.title}</h3>
              <span>{MARKS[test.mark]}</span>
            </div>
            <p className="finding">{test.finding}</p>
            <p className="meaning">{test.meaning}</p>
          </li>
        ))}
      </ol>

      <dl className="tiles" data-reveal>
        <div className="card tile">
          <dt>Price</dt>
          <dd>{assay.market ? price(assay.market.priceUsd) : "—"}</dd>
        </div>
        <div className="card tile">
          <dt>In the pools</dt>
          <dd>{assay.market ? money(assay.market.liquidityUsd) : "—"}</dd>
        </div>
        <div className="card tile">
          <dt>Market cap</dt>
          <dd>{assay.market?.marketCapUsd ? money(assay.market.marketCapUsd) : "—"}</dd>
        </div>
        <div className="card tile">
          <dt>Volume, 24h</dt>
          <dd>{assay.market ? money(assay.market.volume24hUsd) : "—"}</dd>
        </div>
        <div className="card tile">
          <dt>Supply</dt>
          <dd>{quantity(assay.supply)}</dd>
        </div>
      </dl>

      <div className="duo">
        {holders && holders.length > 0 && (
          <section className="parchment" data-reveal aria-label="Largest holders">
            <div className="list-head">
              <h2>Largest holders</h2>
              <span>share of supply</span>
            </div>
            <ol className="rows holders">
              {holders.map((h, i) => (
                <li key={h.account}>
                  <span className="rank">{String(i + 1).padStart(2, "0")}</span>
                  <div className="name">
                    <a className="cover" href={`https://solscan.io/account/${h.owner ?? h.account}`} target="_blank" rel="noreferrer">
                      <b>{shorten(h.owner ?? h.account, 5)}</b>
                    </a>
                    <span className={h.programme ? "programme" : undefined}>{h.label ?? (h.programme ? "Pool, curve or locker" : "Purse")}</span>
                  </div>
                  <div className="worth">
                    <b>{percent(h.percent)}</b>
                  </div>
                  <span className="bar" style={{ "--at": `${Math.max(1, (h.percent / widest) * 100)}%` } as React.CSSProperties}>
                    <i />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="card share" data-reveal style={{ "--i": 1 } as React.CSSProperties} aria-label="Share">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/assay/${assay.mint}/card`} alt="Share card for this assay" loading="lazy" />
          <ShareActions
            text={`${showSymbol ? `$${assay.symbol}` : assay.name} assayed at the goblin bank: ${verdict.stamp.toUpperCase()}. ${assay.score} marks against, of 100.`}
            path={`/assay/${assay.mint}`}
            card={`/assay/${assay.mint}/card`}
          />
          <div className="footnotes">
            <p>
              Construction read directly from Solana. Market figures from DexScreener
              {assay.facts.lpLockedPct !== undefined && "; lock record from RugCheck"}
              {assay.holdersSource === "rugcheck" && "; holders from RugCheck"}.
            </p>
            <p>An assay reads the chain at the moment of asking. It cannot see intent, and it is not advice to buy or sell.</p>
            <p>The teller&rsquo;s remark is written by a language model from the findings above. It is colour, not counsel.</p>
            {assay.market?.url && (
              <p>
                <a href={assay.market.url} target="_blank" rel="noreferrer" style={{ color: "var(--gold-2)", fontStyle: "normal" }}>
                  See its market on DexScreener →
                </a>
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
