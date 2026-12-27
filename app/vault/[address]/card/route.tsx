import { card, INK } from "@/lib/card";
import { shorten } from "@/lib/address";
import { getVault } from "@/lib/vault";

function Column({ label, value, size, colour }: { label: string; value: string; size: number; colour: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "0 30px" }}>
      <div style={{ display: "flex", fontFamily: "Display", fontSize: size * 1.2, lineHeight: 1, color: colour }}>{value}</div>
      <div style={{ display: "flex", marginTop: 10, fontFamily: "Display", fontSize: 28, letterSpacing: 3, color: INK.muted, textTransform: "none" }}>{label}</div>
    </div>
  );
}

export async function GET(_request: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const result = await getVault(address);
  if (!result.ok) return new Response("No statement could be drawn up for this address.", { status: 404 });
  const { vault } = result;
  const galleons = vault.purse.galleons.toLocaleString("en-GB");
  const size = galleons.length > 9 ? 98 : galleons.length > 6 ? 132 : 170;

  return card(
    `Vault No. ${vault.vaultNumber}`,
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "flex-end" }}>
        <Column label="Galleons" value={galleons} size={size} colour={INK.gold} />
        <Column label="Sickles" value={String(vault.purse.sickles)} size={size * 0.52} colour={INK.text} />
        <Column label="Knuts" value={String(vault.purse.knuts)} size={size * 0.52} colour={INK.text} />
      </div>
      <div style={{ display: "flex", marginTop: 34, fontFamily: "Body", fontStyle: "italic", fontSize: 46, color: INK.text }}>
        Standing: {vault.standing.title}
      </div>
    </div>,
    shorten(vault.address),
    undefined,
    "bank",
  );
}
