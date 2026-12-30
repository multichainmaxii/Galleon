import { ImageResponse } from "next/og";
import { CARD, Coin, INK, loadFonts } from "@/lib/card";

export const size = CARD;
export const contentType = "image/png";
export const alt = "Galleon, the Goblin Bank of Solana";

export default async function OpenGraph() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", backgroundImage: "linear-gradient(180deg, #24105e 0%, #6d3be0 70%, #8b5cf6 100%)", fontFamily: "Body", fontWeight: 900 }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <Coin size={210} />
          <div style={{ display: "flex", marginLeft: 34, fontFamily: "Display", fontSize: 250, lineHeight: 1, color: INK.gold, textShadow: `0 12px 0 ${INK.ink}` }}>Galleon</div>
        </div>
        <div style={{ display: "flex", marginTop: 26, padding: "12px 34px", fontFamily: "Display", fontSize: 50, color: INK.ink, backgroundColor: INK.mint, border: `6px solid ${INK.ink}`, borderRadius: 60 }}>The Goblin Bank of Solana</div>
        <div style={{ display: "flex", marginTop: 26, fontSize: 40, color: INK.cream }}>Count your gold. Catch the fakes.</div>
      </div>
    ),
    { ...CARD, fonts: await loadFonts() },
  );
}
