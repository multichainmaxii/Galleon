import { finishSvg } from "@/components/card/grain";
import { Ink } from "@/components/card/ink";
import { lane, tidy } from "@/components/card/lane";

/** The first screen's view down the lane, drawn once at build time: wide for desks, tall for phones. Kept out of the page so the words arrive first. */
const VIEWS = { "wide.svg": { w: 1600, h: 1000, x: 800, y: 640, lens: 860, half: 3.3 }, "tall.svg": { w: 640, h: 1280, x: 320, y: 860, lens: 520, half: 2.5, near: 3.2 } } as const;
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(VIEWS).map((shape) => ({ shape }));

export async function GET(_: Request, { params }: { params: Promise<{ shape: string }> }) {
  const view = VIEWS[(await params).shape as keyof typeof VIEWS];
  if (!view) return new Response("No such view", { status: 404 });
  const k = new Ink(), art = tidy(lane(k, view)) + finishSvg(view.w, view.h, view.x, view.y, 0.85, 0.45);
  return new Response(k.svg(view.w, view.h, art).replace("<svg ", '<svg preserveAspectRatio="xMidYMid slice" '), { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400, stale-while-revalidate=604800" } });
}
