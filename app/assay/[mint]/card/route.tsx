import { Bottle } from "@/components/Badges";
import { card, INK } from "@/lib/card";
import { getAssay } from "@/lib/assay";
import { shorten } from "@/lib/address";
import { VERDICTS, type Verdict } from "@/lib/scoring";

const TONE: Record<Verdict, { ink: string; art: [string, string] }> = {
  "goblin-minted": { ink: "#0a9a55", art: ["#c9ffe2", "#18c46e"] },
  tarnished: { ink: "#d97a06", art: ["#ffe9b8", "#f59e0b"] },
  "leprechaun-gold": { ink: "#e02d2d", art: ["#ffd0d0", "#ff5a4f"] },
};
const MARK: Record<string, string> = { sound: "#22d67a", caution: "#ffb020", fault: "#ff4d4d", noted: "#58b8ff", unknown: "#b9b4c8" };

export async function GET(_request: Request, { params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  const result = await getAssay(mint);
  if (!result.ok) return new Response("No certificate could be drawn up for this address.", { status: 404 });
  const { assay } = result;
  const verdict = VERDICTS[assay.verdict];
  const tone = TONE[assay.verdict];
  const name = assay.name.length > 20 ? `${assay.name.slice(0, 19)}…` : assay.name;
  const showSymbol = assay.symbol !== "—" && assay.symbol.toLowerCase() !== assay.name.toLowerCase();

  return card({
    name,
    kind: "Assay Office",
    tone: tone.art,
    art: (
      <div style={{ display: "flex" }}>
        <Bottle shape={1} colour={tone.ink} size={300} />
      </div>
    ),
    body: (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontWeight: 900, fontSize: 19, letterSpacing: 3, color: INK.muted }}>THE CAULDRON FINDS</div>
          {showSymbol && <div style={{ display: "flex", fontFamily: "Mono", fontWeight: 500, fontSize: 24, color: INK.muted }}>${assay.symbol.slice(0, 12)}</div>}
        </div>
        <div style={{ display: "flex" }}>
          <div
            style={{
              display: "flex",
              padding: "6px 24px 2px",
              fontFamily: "Display",
              fontSize: verdict.stamp.length > 10 ? 78 : 100,
              lineHeight: 1.1,
              color: tone.ink,
              border: `7px solid ${tone.ink}`,
              borderRadius: 22,
              transform: "rotate(-3deg)",
            }}
          >
            {verdict.stamp.toUpperCase()}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 60, lineHeight: 1, marginRight: 14 }}>{assay.score}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontWeight: 900, fontSize: 20 }}>marks against, of 100</div>
            <div style={{ display: "flex", marginTop: 6 }}>
              {assay.tests.map((test) => (
                <div key={test.id} style={{ display: "flex", width: 30, height: 30, marginRight: 8, borderRadius: 30, border: `4px solid ${INK.ink}`, backgroundColor: MARK[test.mark] }} />
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, lineHeight: 1.3 }}>{verdict.line}</div>
      </div>
    ),
    footer: shorten(assay.mint),
  });
}
