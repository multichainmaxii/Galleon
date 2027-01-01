import { ImageResponse } from "next/og";
import { CARD_SIZE, CardFace } from "@/components/card/CardFace";
import { readRequest, resolveCard } from "@/components/card/data";
import { cardFonts } from "@/components/card/fonts";
import { picture } from "@/components/card/picture";
import { caller, inLane, tooMany } from "@/lib/rpc";
import { LIVE } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const say = (status: number, text: string) => new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await params, query = new URL(req.url).searchParams;
  const asked = readRequest(wallet, { look: query.get("look"), wear: query.get("wear") });
  if (typeof asked === "string") return say(400, asked);
  if (LIVE && asked.real && tooMany(req, "crowd")) return say(429, "The card press needs a breather. Try again in a minute.");
  try {
    const card = await inLane("crowd", () => resolveCard(asked), caller(req));
    // Drawn in full before answering, so a failure is a proper error and not half a picture.
    const png = await new ImageResponse(<CardFace card={card} art={await picture(card.look, card.outfit)} />, { ...CARD_SIZE, fonts: await cardFonts() }).arrayBuffer();
    const settled = card.source !== "unread" && card.complete && !card.missing;
    return new Response(png, { headers: {
      "content-type": "image/png",
      "cache-control": settled ? `public, max-age=60, s-maxage=${card.source === "demo" ? 3600 : 120}, stale-while-revalidate=600` : "no-store",
    } });
  } catch (e) {
    console.error("card:", e instanceof Error ? e.name : "failed");
    return say(500, "The ink spilled. Give the card another go in a moment.");
  }
}
