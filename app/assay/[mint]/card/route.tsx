import { card } from "@/lib/card";
import { getAssay } from "@/lib/assay";
import { VERDICTS, type Verdict } from "@/lib/scoring";

const INK: Record<Verdict, string> = { "goblin-minted": "#6fc4a2", tarnished: "#e0a23c", "leprechaun-gold": "#e0655a" };

export async function GET(_request: Request, { params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  const result = await getAssay(mint);
  if (!result.ok) return new Response("No certificate could be drawn up for this address.", { status: 404 });
  const { assay } = result;
  const verdict = VERDICTS[assay.verdict];
  const ink = INK[assay.verdict];
  const name = assay.name.length > 28 ? `${assay.name.slice(0, 27)}…` : assay.name;

  return card(
    "Certificate of Assay",
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", fontFamily: "Fell", fontSize: 54 }}>
        {name}
        {assay.symbol !== "—" && assay.symbol.toLowerCase() !== assay.name.toLowerCase() && <span style={{ color: "#a9a590", marginLeft: 18 }}>{assay.symbol}</span>}
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 26,
          padding: 6,
          border: `5px solid ${ink}`,
          borderRadius: 10,
          transform: "rotate(-4deg)",
        }}
      >
        <div
          style={{
            display: "flex",
            padding: "6px 44px 2px",
            border: `1.5px solid ${ink}`,
            borderRadius: 5,
            fontFamily: "Fell",
            fontSize: verdict.stamp.length > 10 ? 80 : 92,
            letterSpacing: 4,
            color: ink,
          }}
        >
          {verdict.stamp.toUpperCase()}
        </div>
      </div>
      <div style={{ display: "flex", marginTop: 34, fontFamily: "Fell", fontStyle: "italic", fontSize: 34, color: "#cfc8b3" }}>
        {verdict.line} {assay.score} marks against, of 100.
      </div>
    </div>,
    "The Assay Office · The Goblin Bank of Solana",
  );
}
