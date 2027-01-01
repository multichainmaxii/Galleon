import { ImageResponse } from "next/og";
import { Still, Title } from "@/components/card/CardFace";
import { cardFonts } from "@/components/card/fonts";
import { picture } from "@/components/card/picture";
import { STREET_NAME } from "@/components/ui/names";

export const alt = "Emberwick Row at night: a wizard in a lantern hat under a street lamp, wand alight, with a small dragon on the gatepost";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const art = await picture({ body: 1, skin: 2, hair: 5, hairColor: 2, face: 0, robe: 1 }, { hat: "hat-lantern", wand: "wand-emberheart", pet: "pet-dragon", guild: "guild-cinderfox" });
  return new ImageResponse(
    <Still art={art} {...size}>
      <div style={{ display: "flex" }} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Title lines={STREET_NAME.split(" ")} most={150} />
        <div style={{ display: "flex", marginTop: 22, fontSize: 33, lineHeight: 1.25 }}>Burn $GALLEON for wands, companions and robes.</div>
      </div>
    </Still>, { ...size, fonts: await cardFonts() });
}
