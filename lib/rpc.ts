/**
 * Server side only: a small, polite JSON-RPC client, the caches shared by the chain code, and the
 * JSON answers used by the API routes. Errors never carry the endpoint, which may hold a key.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import type { ApiError } from "./types";

const endpoint = () => process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
/** The public endpoint can take over ten seconds for a full page of history. */
const TIMEOUT = 20_000;
const TRIES = 5;

export class ChainError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
    this.name = "ChainError";
  }
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * Who is asking. "buyer" is /api/prepare and /api/confirm, "check" is the fresh look at a wallet
 * that comes before a purchase or right after one, and "crowd" is everything else.
 */
export type Lane = "buyer" | "check" | "crowd";
const ORDER: readonly Lane[] = ["buyer", "check", "crowd"];
/** Calls that may be running when a lane starts another, so the last ones are always kept for buyers. */
export const CEILING: Readonly<Record<Lane, number>> = { buyer: 8, check: 6, crowd: 3 };
/** Of those, how many one address may have running, so a few addresses cannot hold a whole lane while the node is slow. */
export const SHARE: Readonly<Record<Lane, number>> = { buyer: 2, check: 1, crowd: 2 };
/** Calls each lane may have waiting. */
export const QUEUE = 100;
export const FULL = 503;

type Waiting = { who: string | null; go: () => void; refuse: (why: ChainError) => void };
/**
 * Runs jobs a few at a time, buyers first. Within a lane, addresses take turns, whoever has waited
 * longest since their last turn first. A full line does not grow: the address with the most
 * waiting loses its newest place to a newcomer with fewer, and otherwise the newcomer is refused.
 * Work of our own, with no address, counts as one caller and has no share of its own to stay in.
 */
export function limiter(ceiling: Readonly<Record<Lane, number>> = CEILING, queue = QUEUE, share: Readonly<Record<Lane, number>> = SHARE) {
  let running = 0, turn = 0;
  const lines: Record<Lane, Waiting[]> = { buyer: [], check: [], crowd: [] };
  const active = new Map<string, number>(), served = new Map<string, number>();
  const name = (lane: Lane, who: string | null) => `${lane}:${who ?? ""}`;
  const pick = (lane: Lane): Waiting | undefined => {
    let best = -1, since = Infinity;
    lines[lane].forEach(({ who }, i) => {
      const key = name(lane, who), last = served.get(key) ?? -1;
      if (last < since && (who === null || (active.get(key) ?? 0) < share[lane])) { best = i; since = last; }
    });
    return best < 0 ? undefined : lines[lane].splice(best, 1)[0];
  };
  const next = () => {
    for (const lane of ORDER) while (running < ceiling[lane]) {
      const chosen = pick(lane);
      if (!chosen) break;
      const key = name(lane, chosen.who);
      running++;
      active.set(key, (active.get(key) ?? 0) + 1);
      served.set(key, turn++);
      chosen.go();
    }
  };
  /** Makes room in a full line, or says there is none. */
  const squeeze = (lane: Lane, who: string | null): boolean => {
    const line = lines[lane], held = new Map<string | null, number>();
    for (const w of line) held.set(w.who, (held.get(w.who) ?? 0) + 1);
    const [most, count] = [...held].reduce((a, b) => (b[1] > a[1] ? b : a), [null, 0] as [string | null, number]);
    if (count <= (held.get(who) ?? 0) + 1) return false;
    line.splice(line.findLastIndex((w) => w.who === most), 1)[0].refuse(new ChainError("The line is full", FULL));
    return true;
  };
  return async <T>(lane: Lane, job: () => Promise<T>, who: string | null = null): Promise<T> => {
    if (lines[lane].length >= queue && !squeeze(lane, who)) throw new ChainError("The line is full", FULL);
    await new Promise<void>((go, refuse) => { lines[lane].push({ who, go, refuse }); next(); });
    const key = name(lane, who);
    try {
      return await job();
    } finally {
      running--;
      const left = (active.get(key) ?? 1) - 1;
      if (left) active.set(key, left);
      else {
        active.delete(key);
        if (!lines[lane].some((w) => w.who === who)) served.delete(key);
      }
      next();
    }
  };
}
const slot = limiter();

type Asking = { lane: Lane; /** the address asking, if known */ who: string | null; /** when to stop starting new work and answer with what there is */ until: number };
const asking = new AsyncLocalStorage<Asking>();
/** Under the page's own 30 second wait, so a long read answers "not finished" and carries on next time. */
const PATIENCE = 22_000;
const lane = (): Lane => asking.getStore()?.lane ?? "crowd";
const who = () => asking.getStore()?.who ?? null;
/**
 * Who may share a call or a reading under way. Everybody in the crowd does. Buyers share only with
 * their own address, or they could be left waiting on work that belongs to somebody flooding us.
 */
const company = () => (lane() === "crowd" ? "crowd" : `${lane()}:${who() ?? ""}`);
/** The moment by which the current request should stop starting new reads. */
export const deadline = () => asking.getStore()?.until ?? Date.now() + PATIENCE;
export const inLane = <T>(lane: Lane, run: () => Promise<T>, who: string | null = null): Promise<T> => asking.run({ lane, who, until: Date.now() + PATIENCE }, run);

/** "Minimum context slot has not been reached": this node lags. Another, or the same one soon, will do. */
const BEHIND = -32016;
type Reply = { result?: unknown; error?: { code?: number; message?: string } };
const flying = new Map<string, { at: number; job: Promise<unknown> }>();
/** A call older than this may already hold an old answer, so a new caller does not join it. */
const JOIN = 2_000;

/** One call. Identical calls just begun by the same company share an answer; busy and broken answers are retried with growing waits. */
export function rpc<T>(method: string, params: readonly unknown[]): Promise<T> {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const key = `${company()}:${body}`;
  const shared = flying.get(key);
  if (shared && Date.now() - shared.at < JOIN) return shared.job as Promise<T>;
  const mine = { at: Date.now(), job: attempt<T>(method, body).finally(() => { if (flying.get(key) === mine) flying.delete(key); }) };
  flying.set(key, mine);
  return mine.job as Promise<T>;
}

async function attempt<T>(method: string, body: string): Promise<T> {
  const until = deadline();
  for (let n = 0; ; n++) {
    let wait = 500 * 2 ** n + Math.random() * 200;
    try {
      const got = await slot(lane(), async () => {
        const res = await fetch(endpoint(), {
          method: "POST", body, headers: { "content-type": "application/json" },
          signal: AbortSignal.timeout(TIMEOUT), cache: "no-store",
        });
        const after = Number(res.headers.get("retry-after"));
        if (after > 0) wait = Math.min(after * 1000, 5000);
        const reply = (await res.json().catch(() => null)) as Reply | null;
        return { status: res.status, reply };
      }, who());
      const code = got.reply?.error?.code;
      if (got.reply && !got.reply.error && got.status < 400 && "result" in got.reply) return got.reply.result as T;
      const busy = got.status === 429 || code === 429 || got.status >= 500 || code === -32005 || code === BEHIND || code === -32603 || !got.reply;
      // The message is kept off the error: some providers echo the request address in it.
      if (!busy) throw new ChainError(`${method} was refused`, code ?? got.status);
      if (n + 1 >= TRIES || Date.now() + wait > until) throw new ChainError(`${method} is busy`, 429);
    } catch (e) {
      if (e instanceof ChainError) throw e;
      if (n + 1 >= Math.min(TRIES, 2) || Date.now() + wait > until) throw new ChainError(`${method} could not be reached`);
    }
    await sleep(wait);
  }
}

type Kept = { /** when the reading began, so an answer is never thought newer than it is */ at: number; value: unknown };
const kept = new Map<string, Kept>();
const making = new Map<string, { at: number; job: Promise<unknown> }>();
const KEEP = 3000;
/** Room for unlimited callers without unlimited memory: the least recently used goes first. */
function keep(key: string, value: unknown, at: number) {
  if ((kept.get(key)?.at ?? 0) > at) return;
  kept.delete(key);
  kept.set(key, { at, value });
  if (kept.size > KEEP) kept.delete(kept.keys().next().value as string);
}

/**
 * Memory cache. `maxAge` is how old an answer this caller will accept, so a caller that needs the
 * latest can pass a small number; it will not settle for a reading that began earlier than that
 * either. Buyers never wait on a reading stuck in a slower lane. With `stale`, an old answer beats
 * an error.
 */
export async function cached<T>(key: string, maxAge: number, make: () => Promise<T>, stale = false): Promise<T> {
  const old = kept.get(key);
  if (old && Date.now() - old.at < maxAge) {
    kept.delete(key);
    kept.set(key, old);
    return old.value as T;
  }
  const place = `${company()}:${key}`;
  let mine = making.get(place) as { at: number; job: Promise<T> } | undefined;
  if (!mine || Date.now() - mine.at >= maxAge) {
    const at = Date.now();
    const made = { at, job: make().then((value) => (keep(key, value, at), value)).finally(() => { if (making.get(place) === made) making.delete(place); }) };
    making.set(place, mine = made);
  }
  try {
    return await mine.job;
  } catch (e) {
    if (old && stale) return old.value as T;
    throw e;
  }
}
export const peek = <T>(key: string) => kept.get(key)?.value as T | undefined;
export const forgetAll = () => { kept.clear(); making.clear(); flying.clear(); visits.clear(); };

/**
 * For things that can never change. Kept in memory and in Next's data cache, which usually outlives
 * the server but may drop an entry at any time, so nothing here may be the only copy. A failure inside `make` is thrown and so never stored.
 */
export function forever<T>(key: string, make: () => Promise<T>): Promise<T> {
  return cached(key, Infinity, async () => {
    let ran = false;
    let made: { value: T } | undefined;
    try {
      const { unstable_cache } = await import("next/cache");
      return await unstable_cache(async () => {
        ran = true;
        const value = await make();
        made = { value };
        return value;
      }, [key], { revalidate: false })();
    } catch (e) {
      if (made) return made.value;
      if (ran) throw e;
      return make(); // No data cache here, for example in a script.
    }
  });
}

/** Both halves must share this one function: Next makes the function's text part of the key. */
async function shelf<T>(key: string, seconds: number | false, make: () => Promise<T>): Promise<T> {
  const { unstable_cache } = await import("next/cache");
  return unstable_cache(async () => make(), [key], { revalidate: seconds })();
}
/** Something saved with `store`, or undefined. It may be old, or missing, at any time. */
export async function recall<T>(key: string): Promise<T | undefined> {
  try {
    return await shelf<T>(key, false, async () => { throw new Error("nothing saved"); });
  } catch {
    return undefined;
  }
}
/**
 * Saves a value in Next's data cache, unless the one there is younger than `seconds`. Several
 * servers may write the same key and the last one wins, so save only what is safe to find old.
 */
export async function store<T>(key: string, value: T, seconds: number): Promise<void> {
  await shelf(key, seconds, async () => value).catch(() => undefined);
}

/** Reads JSON from a public web API, or null. Never throws. */
export async function webJson(url: string): Promise<unknown> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { accept: "application/json" }, cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** Success. `seconds` is how long the edge may share the answer; 0 means never. */
export const answer = <T>(data: T, seconds = 0) =>
  Response.json(data, {
    headers: { "cache-control": seconds ? `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds * 4}` : "no-store" },
  });
export const refuse = (status: number, error: string) =>
  Response.json({ error } satisfies ApiError, { status, headers: { "cache-control": "no-store" } });
/** Requests one address may make in a minute, for each lane. Buying asks about thirty times a minute. */
export const VISITS: Readonly<Record<Lane, number>> = { buyer: 120, check: 40, crowd: 90 };
const MINUTE = 60_000;
const visits = new Map<string, { since: number; count: number }>();
/** Who is calling, as the host reports it. IPv6 visitors hold a whole /64, so that is what is counted. */
export function caller(req: Request): string | null {
  const ip = (req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0])?.trim();
  if (!ip) return null;
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const gap = tail === undefined ? 0 : 8 - left.length - (tail ? tail.split(":").length : 0);
  return [...left, ...Array<string>(Math.max(gap, 0)).fill("0")].slice(0, 4).join(":");
}
/**
 * A best-effort limit, kept in this server's memory only: another server counts separately and a
 * restart forgets. It slows a careless script. It is no answer to a determined flood.
 */
export function tooMany(req: Request, lane: Lane): boolean {
  const who = caller(req);
  if (!who) return false;
  const key = `${lane}:${who}`, now = Date.now();
  let seen = visits.get(key);
  if (!seen || now - seen.since >= MINUTE) {
    visits.delete(key);
    visits.set(key, seen = { since: now, count: 0 });
    if (visits.size > 5000) visits.delete(visits.keys().next().value as string);
  }
  return ++seen.count > VISITS[lane];
}

/**
 * Runs a route and turns any failure into a calm JSON answer with nothing internal in it. With a
 * `gate`, the caller is counted and the route's chain calls go in that lane.
 */
export async function route(run: () => Promise<Response>, gate?: { req: Request; lane: Lane }): Promise<Response> {
  if (gate && tooMany(gate.req, gate.lane)) return refuse(429, "That is a lot of knocking. Give the Row a minute, then try again.");
  try {
    return await inLane(gate?.lane ?? "crowd", run, gate ? caller(gate.req) : null);
  } catch (e) {
    console.error("api:", e instanceof ChainError ? e.message : e instanceof Error ? e.name : "failed");
    return refuse(503, "The chain is slow to answer just now. Try again in a moment.");
  }
}
