import { card, cardStyles } from "@/lib/card";
import { shorten } from "@/lib/address";
import { getVault } from "@/lib/vault";

const { GOLD } = cardStyles;

function Column({ label, value, size }: { label: string; value: string; size: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "0 34px" }}>
      <div style={{ display: "flex", fontFamily: "Caps", fontSize: 24, letterSpacing: 5, color: GOLD }}>{label}</div>
      <div style={{ display: "flex", fontFamily: "Garamond", fontSize: size, lineHeight: 1.05, letterSpacing: -2 }}>{value}</div>
    </div>
  );
}

export async function GET(_request: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const result = await getVault(address);
  if (!result.ok) return new Response("No statement could be drawn up for this address.", { status: 404 });
  const { vault } = result;
  const galleons = vault.purse.galleons.toLocaleString("en-GB");
  const size = galleons.length > 9 ? 110 : galleons.length > 6 ? 140 : 170;

  return card(
    "Statement of Account",
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "flex-end" }}>
        <Column label="Galleons" value={galleons} size={size} />
        <div style={{ display: "flex", width: 1, height: size * 0.7, background: "rgba(200,162,76,.5)" }} />
        <Column label="Sickles" value={String(vault.purse.sickles)} size={size * 0.62} />
        <div style={{ display: "flex", width: 1, height: size * 0.7, background: "rgba(200,162,76,.5)" }} />
        <Column label="Knuts" value={String(vault.purse.knuts)} size={size * 0.62} />
      </div>
      <div style={{ display: "flex", marginTop: 26, fontFamily: "Fell", fontStyle: "italic", fontSize: 40, color: "#ecd791" }}>
        Standing: {vault.standing.title}
      </div>
    </div>,
    `Vault No. ${vault.vaultNumber} · ${shorten(vault.address)} · The Goblin Bank of Solana`,
  );
}
