/**
 * Server side only: a small, polite JSON-RPC client, the caches shared by the chain code, and the
 * JSON answers used by the API routes. Errors never carry the endpoint, which may hold a key.
 */
import type { ApiError } from "./types";

const endpoint = () => process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
/** The public endpoint can take over ten seconds for a full page of history. */
const TIMEOUT = 20_000;
const TRIES = 5;
const AT_ONCE = 5;

export class ChainError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
    this.name = "ChainError";
  }
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Lets only `max` jobs run at the same time; the rest wait in line. */
export function limiter(max: number) {
  let running = 0;
  const line: (() => void)[] = [];
  return async <T>(job: () => Promise<T>): Promise<T> => {
    if (running >= max) await new Promise<void>((go) => line.push(go));
    else running++;
    try {
      return await job();
    } finally {
      const next = line.shift();
      if (next) next();
      else running--;
    }
  };
}
const slot = limiter(AT_ONCE);

type Reply = { result?: unknown; error?: { code?: number; message?: string } };
const flying = new Map<string, Promise<unknown>>();

/** One call. Identical calls in flight share an answer; busy and broken answers are retried with growing waits. */
export function rpc<T>(method: string, params: readonly unknown[]): Promise<T> {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const shared = flying.get(body);
  if (shared) return shared as Promise<T>;
  const job = attempt<T>(method, body).finally(() => flying.delete(body));
  flying.set(body, job);
  return job;
}

async function attempt<T>(method: string, body: string): Promise<T> {
  for (let n = 0; ; n++) {
    let wait = 500 * 2 ** n + Math.random() * 200;
    try {
      const got = await slot(async () => {
        const res = await fetch(endpoint(), {
          method: "POST", body, headers: { "content-type": "application/json" },
          signal: AbortSignal.timeout(TIMEOUT), cache: "no-store",
        });
        const after = Number(res.headers.get("retry-after"));
        if (after > 0) wait = Math.min(after * 1000, 5000);
        const reply = (await res.json().catch(() => null)) as Reply | null;
        return { status: res.status, reply };
      });
      const code = got.reply?.error?.code;
      if (got.reply && !got.reply.error && got.status < 400 && "result" in got.reply) return got.reply.result as T;
      const busy = got.status === 429 || code === 429 || got.status >= 500 || code === -32005 || code === -32603 || !got.reply;
      // The message is kept off the error: some providers echo the request address in it.
      if (!busy) throw new ChainError(`${method} was refused`, code ?? got.status);
      if (n + 1 >= TRIES) throw new ChainError(`${method} is busy`, 429);
    } catch (e) {
      if (e instanceof ChainError) throw e;
      if (n + 1 >= Math.min(TRIES, 2)) throw new ChainError(`${method} could not be reached`);
    }
    await sleep(wait);
  }
}

type Kept = { at: number; value: unknown };
const kept = new Map<string, Kept>();
const making = new Map<string, Promise<unknown>>();
const KEEP = 3000;
/** Room for unlimited callers without unlimited memory: the least recently written goes first. */
function keep(key: string, value: unknown) {
  kept.delete(key);
  kept.set(key, { at: Date.now(), value });
  if (kept.size > KEEP) kept.delete(kept.keys().next().value as string);
}

/**
 * Memory cache. `maxAge` is how old an answer this caller will accept, so a caller that needs the
 * latest can pass a small number. With `stale`, an old answer beats an error.
 */
export async function cached<T>(key: string, maxAge: number, make: () => Promise<T>, stale = false): Promise<T> {
  const old = kept.get(key);
  if (old && Date.now() - old.at < maxAge) return old.value as T;
  let job = making.get(key) as Promise<T> | undefined;
  if (!job) {
    job = make().then((value) => (keep(key, value), value)).finally(() => making.delete(key));
    making.set(key, job);
  }
  try {
    return await job;
  } catch (e) {
    if (old && stale) return old.value as T;
    throw e;
  }
}
export const peek = <T>(key: string) => kept.get(key)?.value as T | undefined;
export const forgetAll = () => { kept.clear(); making.clear(); };

/**
 * For things that can never change. Kept in memory and in Next's data cache, which outlives the
 * server. A failure inside `make` is thrown and so never stored.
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
/** Runs a route and turns any failure into a calm JSON answer with nothing internal in it. */
export async function route(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    console.error("api:", e instanceof ChainError ? e.message : e instanceof Error ? e.name : "failed");
    return refuse(503, "The chain is slow to answer just now. Try again in a moment.");
  }
}
