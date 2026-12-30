import { POSTS, type Post } from "@/lib/news";
import { answer, cached } from "@/lib/rpc";
import { X_URL } from "@/lib/site";
import type { Owl } from "@/lib/types";

export const dynamic = "force-dynamic";

const NAME = "GalleonBank";
const SOURCE = `https://syndication.twitter.com/srv/timeline-profile/screen-name/${NAME}`;
const HALF_HOUR = 30 * 60_000;
type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === "object" ? (v as Loose) : {});
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** X escapes these three in post text. Ampersand last, so nothing is unescaped twice. */
const plain = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/(?:\s*https:\/\/t\.co\/\w+)+\s*$/, "").trim();

/** Reads the page's own data. Only posts written by the bank count; anything unexpected is skipped. */
function postsFrom(html: string): Post[] {
  const json = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (!json) return [];
  const entries = obj(obj(obj(obj(JSON.parse(json)).props).pageProps).timeline).entries;
  return (Array.isArray(entries) ? entries : []).flatMap((entry): Post[] => {
    const tweet = obj(obj(obj(entry).content).tweet), id = str(tweet.id_str), time = Date.parse(str(tweet.created_at));
    const text = plain(str(tweet.full_text) || str(tweet.text));
    const own = str(obj(tweet.user).screen_name).toLowerCase() === NAME.toLowerCase() && !tweet.retweeted_status;
    return own && /^\d{5,25}$/.test(id) && Number.isFinite(time) && text ? [{ id, text: text.slice(0, 1000), time: Math.floor(time / 1000), url: `${X_URL}/status/${id}` }] : [];
  }).sort((a, b) => b.time - a.time).slice(0, 12);
}

/** After a refusal, X is left alone for a while. */
let quietUntil = 0;
const fromX = () => cached("x-posts", HALF_HOUR, async () => {
  if (Date.now() < quietUntil) throw new Error("resting");
  try {
    const res = await fetch(SOURCE, { signal: AbortSignal.timeout(4000), cache: "no-store", headers: { accept: "text/html" } });
    const posts = res.ok ? postsFrom(await res.text()) : [];
    if (!posts.length) throw new Error("nothing to read");
    return posts;
  } catch (e) {
    quietUntil = Date.now() + HALF_HOUR / 3;
    throw e;
  }
}, true).catch(() => null);

const letter = (p: Post): Owl => ({ id: `x-${p.id}`, kind: "house", from: NAME, fromName: "The Galleon Bank", to: null, text: p.text, time: p.time, url: p.url, demo: false });

/** Owl[], newest first: the bank's own posts, or one letter saying where to find them. */
export async function GET() {
  const posts = (await fromX()) ?? POSTS;
  const letters = posts.length ? posts.map(letter) : [{
    ...letter({ id: "visit", text: "The bank posts its news on X. Tap through to read the latest there.", time: Math.floor(Date.now() / 1000), url: X_URL }),
  }];
  return answer(letters, 600);
}
