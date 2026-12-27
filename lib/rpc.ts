const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

export class RpcError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
    this.name = "RpcError";
  }
  get rateLimited() {
    return this.code === 429;
  }
}

function endpoint() {
  return process.env.SOLANA_RPC_URL || DEFAULT_RPC;
}

async function once<T>(method: string, params: unknown[]): Promise<T> {
  let response: Response;
  try {
    response = await fetch(endpoint(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch (cause) {
    throw new RpcError(`The ledger did not answer (${method}).`, undefined);
  }
  if (response.status === 429) throw new RpcError("Rate limited", 429);
  let body: { result?: T; error?: { code?: number; message?: string } };
  try {
    body = await response.json();
  } catch {
    throw new RpcError(`The ledger answered unintelligibly (${method}, HTTP ${response.status}).`, response.status);
  }
  if (body.error) throw new RpcError(body.error.message ?? "RPC error", body.error.code);
  return body.result as T;
}

/** One JSON-RPC call, retried once if the endpoint asks us to slow down. */
export async function rpc<T>(method: string, params: unknown[], { retry = true } = {}): Promise<T> {
  try {
    return await once<T>(method, params);
  } catch (error) {
    if (retry && error instanceof RpcError && error.rateLimited) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      return once<T>(method, params);
    }
    throw error;
  }
}
