import { card, INK } from "@/lib/card";
import { getAssay } from "@/lib/assay";
import { VERDICTS, type Verdict } from "@/lib/scoring";

const TONE: Record<Verdict, { ink: string; wash: string }> = {
  "goblin-minted": { ink: INK.gold, wash: "rgba(224,164,54,.36)" },
  tarnished: { ink: "#e2b272", wash: "rgba(190,130,60,.3)" },
  "leprechaun-gold": { ink: "#ff6b5e", wash: "rgba(220,50,50,.34)" },
};

export async function GET(_request: Request, { params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  const result = await getAssay(mint);
  if (!result.ok) return new Response("No certificate could be drawn up for this address.", { status: 404 });
  const { assay } = result;
  const verdict = VERDICTS[assay.verdict];
  const tone = TONE[assay.verdict];
  const name = assay.name.length > 26 ? `${assay.name.slice(0, 25)}…` : assay.name;
  const showSymbol = assay.symbol !== "—" && assay.symbol.toLowerCase() !== assay.name.toLowerCase();

  return card(
    "The Assay Office",
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "baseline", fontSize: 38, color: INK.text }}>
        <span style={{ fontWeight: 600 }}>{name}</span>
        {showSymbol && <span style={{ marginLeft: 16, color: INK.muted }}>${assay.symbol}</span>}
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 14,
          fontFamily: "Cinzel",
          fontWeight: 700,
          fontSize: verdict.stamp.length > 10 ? 104 : 136,
          lineHeight: 1.05,
          letterSpacing: 2,
          color: tone.ink,
          textTransform: "uppercase",
        }}
      >
        {verdict.stamp}
      </div>
      <div style={{ display: "flex", marginTop: 10, fontFamily: "Serif", fontStyle: "italic", fontSize: 40, color: INK.text }}>{verdict.line}</div>
    </div>,
    `${assay.score} marks against, of 100`,
    tone.wash,
  );
}
