/**
 * Orbio (orbio.so) is an optional gateway: with ORBIO_API_KEY set, the bank reads
 * Solana through it and the teller writes a remark on each statement. Without a
 * key every caller falls back to what it did before.
 */
const BASE = "https://api.orbio.so/api/v1";

export const orbioEnabled = () => Boolean(process.env.ORBIO_API_KEY);

async function post<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.ORBIO_API_KEY}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
  if (!response.ok || !data || data.error) throw new Error(data?.error?.message ?? `Orbio answered HTTP ${response.status}`);
  return data;
}

/** Call one of Orbio's tools and return its result. */
export async function orbioTool<T>(name: string, args: Record<string, unknown>, timeoutMs = 12_000): Promise<T> {
  const data = await post<{ result: T }>(`/tools/${name}`, args, timeoutMs);
  return data.result;
}

/** One short completion. Returns null rather than throwing: prose is never essential. */
export async function orbioChat(system: string, user: string, maxTokens = 1500): Promise<string | null> {
  if (!orbioEnabled()) return null;
  try {
    const data = await post<{ choices?: { finish_reason?: string; message?: { content?: string } }[] }>(
      "/chat/completions",
      {
        model: process.env.ORBIO_MODEL || "anthropic/claude-sonnet-5.6",
        max_tokens: maxTokens,
        // The allowance covers the model's deliberation as well as its answer; a sentence or two needs little of either.
        reasoning: { effort: "low" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      },
      9_000,
    );
    const choice = data.choices?.[0];
    if (choice?.finish_reason !== "stop") return null;
    return choice.message?.content?.trim() || null;
  } catch {
    return null;
  }
}
