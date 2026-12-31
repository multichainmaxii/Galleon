import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CARD_SIZE } from "@/components/card/CardFace";
import { readRequest, type CardRequest } from "@/components/card/data";
import { encodeLook, encodeOutfit } from "@/lib/look";
import { STREET_NAME as STREET } from "@/components/ui/names";
import { Sign } from "@/components/ui/Sign";
import { LIVE, TOKEN, siteUrl } from "@/lib/site";
import s from "./page.module.css";

type Props = { params: Promise<{ wallet: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function open({ params, searchParams }: Props): Promise<{ asked: CardRequest; card: string; page: string } | null> {
  const [{ wallet }, q] = await Promise.all([params, searchParams]);
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);
  const asked = readRequest(wallet, { look: one(q.look), wear: one(q.wear) });
  if (typeof asked === "string") return null;
  // Rebuilt from what was understood, so nothing else in the address is passed along.
  const query = new URLSearchParams();
  if (asked.look) query.set("look", encodeLook(asked.look));
  if (one(q.wear) !== null) query.set("wear", encodeOutfit(asked.outfit ?? {}));
  const tail = query.size ? `?${query}` : "", base = `/wizard/${asked.wallet}`;
  return { asked, card: `${base}/card${tail}`, page: `${base}${tail}` };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const got = await open(props);
  if (!got) return { title: "No such wizard", robots: { index: false } };
  const { asked } = got, root = siteUrl();
  const title = `${asked.name} of ${STREET}`, description = LIVE && asked.real
    ? `Meet ${asked.name}, dressed in finery bought by burning $${TOKEN.symbol}. Build your own wizard in ${STREET}.`
    : `Meet ${asked.name}, a demo wizard in ${STREET}. Build your own and take a stroll.`;
  const image = { url: root + got.card, ...CARD_SIZE, alt: `Trading card of ${asked.name}`, type: "image/png" };
  return {
    title: { absolute: title }, description, robots: { index: false, follow: true },
    openGraph: { type: "website", siteName: STREET, title, description, url: root + got.page, images: [image] },
    twitter: { card: "summary_large_image", site: "@GalleonBank", title, description, images: [image] },
  };
}

export default async function WizardPage(props: Props) {
  const got = await open(props);
  if (!got) notFound();
  const { asked, card, page } = got, checked = LIVE && asked.real;
  const post = new URLSearchParams({ text: `Meet ${asked.name}, the toast of ${STREET}. $${TOKEN.symbol}`, url: siteUrl() + page });
  return (
    <main className={s.page}>
      <p className={s.kicker}>{STREET} presents</p>
      <h1 className={s.name}><Sign text={asked.name} size={58} /></h1>
      {/* eslint-disable-next-line @next/next/no-img-element -- already the right size, and drawn on demand */}
      <img className={s.card} src={card} width={CARD_SIZE.width} height={CARD_SIZE.height} alt={`Trading card of ${asked.name}: their portrait, what they are wearing and how much they have burned`} />
      <p className={s.note}>{checked
        ? "Read from the chain. Only things this wallet earned by burning can appear on its card."
        : "A demo wizard. This outfit is for show: no real coins were burned for it."}</p>
      <nav className={s.links} aria-label="Next">
        <Link className="btn btn-gold" href="/">Walk the Row</Link>
        <a className="btn btn-oak" href={`https://x.com/intent/post?${post}`} target="_blank" rel="noopener noreferrer">Post on X</a>
        <a className="btn" href={card} download={`${asked.name.toLowerCase().replaceAll(" ", "-")}-card.png`}>Save the card</a>
      </nav>
    </main>
  );
}
