import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/Notice";
import { Purse } from "@/components/Purse";
import { ShareBar } from "@/components/ShareBar";
import { shorten } from "@/lib/address";
import { purseFromKnuts, purseInWords } from "@/lib/currency";
import { longDate, money, quantity } from "@/lib/format";
import { getVault } from "@/lib/vault";

type Props = { params: Promise<{ address: string }> };

const SHOWN = 12;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  const result = await getVault(address);
  if (!result.ok) return { title: "Statement of account", robots: { index: false } };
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
          <Notice
            eyebrow="Wrong counter"
            title="That is a coin, not a customer."
            address={address}
            action={{ href: `/assay/${address}`, label: "Take it to the Assay Office" }}
          >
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
  const shown = vault.holdings.slice(0, SHOWN);
  const rest = vault.holdings.slice(SHOWN);
  const restKnuts = rest.reduce((sum, h) => sum + h.purse.totalKnuts, 0);
  const restPurse = purseFromKnuts(restKnuts);
  const capped = vault.holdings.filter((h) => h.capped).length;

  return (
    <div className="wrap page">
      <article className="sheet">
        <header className="sheet-head">
          <p className="caps">Galleon · The Counting House</p>
          <h1>Statement of Account</h1>
          <div className="sheet-meta">
            <span>
              Vault № <b>{vault.vaultNumber.toLocaleString("en-GB")}</b>
            </span>
            <span>
              Holder{" "}
              <a className="mono" href={`https://solscan.io/account/${vault.address}`} target="_blank" rel="noreferrer" title={vault.address}>
                {shorten(vault.address, 5)}
              </a>
            </span>
            <span>Drawn up {longDate(vault.rates.asOf)}</span>
          </div>
        </header>

        <section className="balance" aria-label="Balance">
          <Purse value={vault.purse} />
          <p className="balance-sub">
            Being {money(vault.totalUsd)} or {money(vault.totalGbp, "£")} in ordinary money, at{" "}
            {vault.rates.galleonsPerSol.toFixed(2)} Galleons to the SOL.
          </p>
        </section>

        <section className="standing" aria-label="Standing">
          <span className="caps dim">Standing at the bank</span>
          <strong>{vault.standing.title}</strong>
          <span>{vault.standing.note}</span>
        </section>

        {vault.holdings.length > 0 ? (
          <table className="ledger">
            <caption className="caps">Contents of the vault</caption>
            <thead>
              <tr>
                <th scope="col">Holding</th>
                <th scope="col" className="num qty">
                  Quantity
                </th>
                <th scope="col" className="num coin-col g">
                  G
                </th>
                <th scope="col" className="num coin-col">
                  S
                </th>
                <th scope="col" className="num coin-col">
                  K
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((h) => (
                <tr key={h.mint}>
                  <td className="asset">
                    {h.symbol === "SOL" ? (
                      <b>SOL</b>
                    ) : (
                      <Link href={`/assay/${h.mint}`} title="Assay this coin">
                        <b>{h.symbol}</b>
                      </Link>
                    )}
                    {h.name && h.name !== h.symbol && <span> · {h.name}</span>}
                    {h.capped && <span> *</span>}
                  </td>
                  <td className="num qty">{quantity(h.quantity)}</td>
                  <td className="num coin-col g">{h.purse.galleons.toLocaleString("en-GB")}</td>
                  <td className="num coin-col">{h.purse.sickles}</td>
                  <td className="num coin-col">{h.purse.knuts}</td>
                </tr>
              ))}
              {rest.length > 0 && (
                <tr>
                  <td className="asset">
                    <em>
                      {rest.length} smaller holding{rest.length === 1 ? "" : "s"}
                    </em>
                  </td>
                  <td className="num qty">—</td>
                  <td className="num coin-col g">{restPurse.galleons.toLocaleString("en-GB")}</td>
                  <td className="num coin-col">{restPurse.sickles}</td>
                  <td className="num coin-col">{restPurse.knuts}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td>Carried forward</td>
                <td className="qty" />
                <td className="num coin-col g">{vault.purse.galleons.toLocaleString("en-GB")}</td>
                <td className="num coin-col">{vault.purse.sickles}</td>
                <td className="num coin-col">{vault.purse.knuts}</td>
              </tr>
            </tfoot>
          </table>
        ) : (
          <p className="notes">The vault was opened and found empty.</p>
        )}

        <div className="notes">
          {vault.unpriced > 0 && (
            <p>
              {vault.unpriced} other token{vault.unpriced === 1 ? " is" : "s are"} held but not counted, there being no
              market deep enough to price {vault.unpriced === 1 ? "it" : "them"} honestly.
            </p>
          )}
          {capped > 0 && (
            <p>* Marked down to what its thin market could actually pay; the holding is larger than its pools.</p>
          )}
          {vault.skipped > 0 && <p>{vault.skipped} further tokens were beyond the day&rsquo;s counting and left out.</p>}
          <p>Collectibles, staked positions and anything lent out are not included.</p>
        </div>

        <ShareBar
          text={`My vault at the goblin bank holds ${purseInWords(vault.purse)}. Standing: ${vault.standing.title}.`}
          path={`/vault/${vault.address}`}
          card={`/vault/${vault.address}/card`}
        />
      </article>

      <div className="afterword">
        <span>Tap any holding to have it assayed.</span>
        <Link href="/#counting-house">Draw up another statement</Link>
      </div>
    </div>
  );
}
