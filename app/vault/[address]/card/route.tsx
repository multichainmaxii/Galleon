import { StandingBadge } from "@/components/Badges";
import { card, INK } from "@/lib/card";
import { shorten } from "@/lib/address";
import { STANDINGS } from "@/lib/currency";
import { getVault } from "@/lib/vault";

const tile = (label: string, value: string, size: number, from: string, to: string, grow = 1) => (
  <div style={{ flex: grow, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "10px 6px 8px", marginRight: 10, border: `5px solid ${INK.ink}`, borderRadius: 22, backgroundImage: `linear-gradient(180deg, ${from}, ${to})` }}>
    <div style={{ display: "flex", fontWeight: 900, fontSize: 17, letterSpacing: 3 }}>{label}</div>
    <div style={{ display: "flex", fontFamily: "Display", fontSize: size, lineHeight: 1.05 }}>{value}</div>
  </div>
);

export async function GET(_request: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  const result = await getVault(address);
  if (!result.ok) return new Response("No statement could be drawn up for this address.", { status: 404 });
  const { vault } = result;
  const galleons = vault.purse.galleons.toLocaleString("en-GB");
  const size = galleons.length > 9 ? 50 : galleons.length > 6 ? 66 : 88;
  const rank = Math.max(0, STANDINGS.findIndex((s) => s.title === vault.standing.title));

  return card({
    name: `Vault No. ${vault.vaultNumber.toLocaleString("en-GB")}`,
    kind: "Counting House",
    tone: ["#c9ffe2", "#18c46e"],
    art: (
      <div style={{ display: "flex" }}>
        <StandingBadge index={rank} size={310} />
      </div>
    ),
    body: (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex" }}>
          {tile("GALLEONS", galleons, size, "#ffe58a", INK.gold, 2.4)}
          {tile("SICKLES", String(vault.purse.sickles), 50, "#ffffff", "#dfe6f5")}
          {tile("KNUTS", String(vault.purse.knuts), 50, "#ffd0a8", "#e59a63")}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontWeight: 900, fontSize: 19, letterSpacing: 3, color: INK.muted }}>THE SORTING HAT SHOUTS</div>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 68, lineHeight: 1.05, color: "#0b8a4c" }}>{vault.standing.title.toUpperCase()}!</div>
        </div>
        <div style={{ display: "flex", fontSize: 24, lineHeight: 1.3, color: INK.ink }}>{vault.standing.note}</div>
      </div>
    ),
    footer: shorten(vault.address),
  });
}
