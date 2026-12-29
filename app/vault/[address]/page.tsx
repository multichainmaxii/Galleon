import type { Metadata } from "next";
import Link from "next/link";
import "./weigh.css";
import { Arrived } from "@/components/Arrived";
import { Copy } from "@/components/Copy";
import { Notice } from "@/components/Notice";
import { Ink, Painting } from "@/components/Painting";
import { Teller } from "@/components/Teller";
import { vaultRemark } from "@/lib/teller";
import { ShareActions } from "@/components/ShareActions";
import { Weighing } from "@/components/Weighing";
import { shorten } from "@/lib/address";
import { purseFromKnuts, purseInWords, STANDINGS, type Purse } from "@/lib/currency";
import { money, quantity } from "@/lib/format";
import { getVault } from "@/lib/vault";

type Props = { params: Promise<{ address: string }> };

const SHOWN = 12;
const gsk = (p: Purse) => `${p.galleons.toLocaleString("en-GB")} G · ${p.sickles} S · ${p.knuts} K`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  const result = await getVault(address);
  if (!result.ok) return { title: "The Counting House", robots: { index: false } };
  const { vault } = result;
  const description = `${purseInWords(vault.purse)}. Standing: ${vault.standing.title}.`;
  return {
    title: `Vault № ${vault.vaultNumber}`,
    description,
    robots: { index: false },
    openGraph: { title: `Vault № ${vault.vaultNumber} — Galleon`, description, images: [`/vault/${address}/card`] },
  };
}

export default async function VaultPage({ params }: Props) {
  const { address } = await params;
  return (
    <>
      <Arrived id={address} />
      <Statement address={address} />
    </>
  );
}

async function Statement({ address }: { address: string }) {
  const result = await getVault(address);

  if (!result.ok) {
    switch (result.reason) {
      case "invalid":
        return (
          <Notice eyebrow="Not an address" title="The clerk cannot read this." address={address}>
            A Solana address runs 32 to 44 characters, letters and numbers only.
          </Notice>
        );
      case "is-mint":
        return (
          <Notice eyebrow="Wrong counter" title="That is a coin, not a customer." address={address} action={{ href: `/assay/${address}`, label: "Take it to the Assay Office" }}>
            This address belongs to a token rather than a wallet. The assayer will see to it.
          </Notice>
        );
      case "rates":
        return (
          <Notice eyebrow="Exchange closed" title="The exchange board is dark.">
            No price could be had for SOL just now, so nothing can be reckoned in Galleons. Try again shortly.
          </Notice>
        );
      case "rate-limited":
        return (
          <Notice eyebrow="A queue has formed" title="The counting house is full." action={{ href: `/vault/${address}`, label: "Ask again" }}>
            Too many customers at once. Give the clerks a moment and ask again.
          </Notice>
        );
      default:
        return (
          <Notice eyebrow="No answer" title="The ledger did not answer." action={{ href: `/vault/${address}`, label: "Ask again" }}>
            Solana could not be reached just now. Nothing is wrong with the address.
          </Notice>
        );
    }
  }

  const { vault } = result;
  const { purse, standing } = vault;
  const shown = vault.holdings.slice(0, SHOWN);
  const rest = vault.holdings.slice(SHOWN);
  const restUsd = rest.reduce((sum, h) => sum + h.usd, 0);
  const restPurse = purseFromKnuts(rest.reduce((sum, h) => sum + h.purse.totalKnuts, 0));
  const capped = vault.holdings.some((h) => h.capped);
  const share = (usd: number) => `${vault.totalUsd > 0 ? Math.max(0.5, (usd / vault.totalUsd) * 100) : 0}%`;
  const progress = standing.next ? Math.min(100, Math.max(2, ((purse.galleons - standing.from) / (standing.next.from - standing.from)) * 100)) : 100;

  return (
    <div className="wrap result">
      <header className="result-top">
        <p className="kicker">The Counting House · Vault № {vault.vaultNumber.toLocaleString("en-GB")}</p>
        <Copy value={vault.address} label={shorten(vault.address, 5)} />
      </header>

      <section className="card crested vault-hero" aria-label="Balance">
        <div className="scene-art" aria-hidden="true">
          <Painting name="chamber" still />
        </div>
        <span className="aura" aria-hidden="true" />
        <Weighing
          galleons={purse.galleons}
          sickles={purse.sickles}
          knuts={purse.knuts}
          words={purseInWords(purse)}
          long={purse.galleons >= 10_000_000}
          standing={standing.title}
          rank={STANDINGS.findIndex((s) => s.title === standing.title) + 1}
        >
          <p className="sub">
            <b>{money(vault.totalUsd)}</b> or <b>{money(vault.totalGbp, "£")}</b> in ordinary money, at{" "}
            {vault.rates.galleonsPerSol.toFixed(2)} Galleons to the SOL.
          </p>
        </Weighing>
      </section>

      <Teller remark={vaultRemark(vault)} />

      <div className="duo">
        <section className="parchment standing" data-reveal aria-label="Standing">
          <Ink name={`s-${standing.title.toLowerCase().replace(/[^a-z]+/g, "-")}`} className="standing-sketch" />
          <p className="kicker">Standing at the bank</p>
          <h2>{standing.title}</h2>
          <p>{standing.note}</p>
          <ul className="ladder mine" aria-label="The ladder of standings">
            {STANDINGS.map((s) => (
              <li key={s.title} className={s.title === standing.title ? "current" : purse.galleons >= s.from ? "held" : undefined}>
                {s.title}
              </li>
            ))}
          </ul>
          <div className="progress">
            <div className="progress-bar" style={{ "--at": `${progress}%` } as React.CSSProperties}>
              <i />
            </div>
            <div className="progress-row">
              {standing.next ? (
                <>
                  <span>
                    {(standing.next.from - purse.galleons).toLocaleString("en-GB")} Galleons to {standing.next.title}
                  </span>
                  <span className="mono">{standing.next.from.toLocaleString("en-GB")} G</span>
                </>
              ) : (
                <span>The lowest level. There is nowhere deeper to go.</span>
              )}
            </div>
          </div>
        </section>

        <section className="card share" data-reveal style={{ "--i": 1 } as React.CSSProperties} aria-label="Share">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/vault/${vault.address}/card`} alt="Share card for this vault" loading="lazy" />
          <ShareActions
            text={`My vault at the goblin bank holds ${purseInWords(purse)}. Standing: ${standing.title}.`}
            path={`/vault/${vault.address}`}
            card={`/vault/${vault.address}/card`}
          />
        </section>
      </div>

      <section className="parchment" data-reveal aria-label="Holdings">
        <div className="list-head">
          <h2>Contents of the vault</h2>
          <span>Tap a coin to assay it</span>
        </div>
        {vault.holdings.length > 0 ? (
          <ul className="rows">
            {shown.map((h) => (
              <li key={h.mint}>
                {h.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="token-img" src={h.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
                ) : (
                  <span className="token-img" aria-hidden="true">
                    {h.symbol === "SOL" ? "◎" : h.symbol.replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?"}
                  </span>
                )}
                <div className="name">
                  {h.symbol === "SOL" ? (
                    <b>SOL</b>
                  ) : (
                    <Link className="cover" href={`/assay/${h.mint}`}>
                      <b>
                        {h.symbol}
                        {h.capped && " *"}
                      </b>
                    </Link>
                  )}
                  <span>
                    {quantity(h.quantity)}
                    {h.name && h.name !== h.symbol ? ` · ${h.name}` : ""}
                  </span>
                </div>
                <div className="worth">
                  <b>{gsk(h.purse)}</b>
                  <span>{money(h.usd)}</span>
                </div>
                <span className="bar" style={{ "--at": share(h.usd) } as React.CSSProperties}>
                  <i />
                </span>
              </li>
            ))}
            {rest.length > 0 && (
              <li>
                <span className="token-img" aria-hidden="true">
                  +
                </span>
                <div className="name">
                  <b>
                    {rest.length} smaller holding{rest.length === 1 ? "" : "s"}
                  </b>
                </div>
                <div className="worth">
                  <b>{gsk(restPurse)}</b>
                  <span>{money(restUsd)}</span>
                </div>
              </li>
            )}
          </ul>
        ) : (
          <p>The vault was opened and found empty.</p>
        )}
        <div className="footnotes">
          {vault.unpriced > 0 && (
            <p>
              {vault.unpriced} other token{vault.unpriced === 1 ? " is" : "s are"} held but not counted: no market deep
              enough to price {vault.unpriced === 1 ? "it" : "them"} honestly.
            </p>
          )}
          {capped && <p>* Marked down to what its thin market could actually pay.</p>}
          {vault.skipped > 0 && <p>{vault.skipped} further tokens were beyond the day&rsquo;s counting.</p>}
          <p>Collectibles, staked positions and anything lent out are not included.</p>
        </div>
      </section>
    </div>
  );
}
