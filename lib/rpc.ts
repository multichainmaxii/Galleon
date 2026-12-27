import { orbioEnabled, orbioTool } from "./orbio";

const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

/** The reads Orbio's Solana tool offers; anything else must go to an RPC endpoint. */
const VIA_ORBIO = new Set(["getBalance", "getAccountInfo", "getTokenAccountsByOwner", "getMultipleAccounts", "getTokenAccountBalance", "getTokenSupply", "getTokenLargestAccounts"]);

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

async function viaOrbio<T>(method: string, params: unknown[]): Promise<T> {
  try {
    return await orbioTool<T>("solana.read", { method, params });
  } catch (cause) {
    throw new RpcError(cause instanceof Error ? cause.message : `The ledger did not answer (${method}).`);
  }
}

async function direct<T>(method: string, params: unknown[], retry: boolean): Promise<T> {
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

/** Whether another route is worth trying: the endpoint was busy, unreachable or refuses the method. */
const worthAnotherRoute = (error: unknown) =>
  error instanceof RpcError && (error.rateLimited || error.code === undefined || error.code === 403 || error.code === 410);

/**
 * One JSON-RPC call. A configured SOLANA_RPC_URL is asked first, with Orbio behind
 * it; with only an Orbio key, Orbio is asked first and the public endpoint second.
 * The public endpoint refuses some reads outright (the largest holders, for one).
 */
export async function rpc<T>(method: string, params: unknown[], { retry = true } = {}): Promise<T> {
  const orbio = orbioEnabled() && VIA_ORBIO.has(method);
  if (!orbio) return direct<T>(method, params, retry);
  if (process.env.SOLANA_RPC_URL) {
    try {
      return await direct<T>(method, params, false);
    } catch (error) {
      if (!worthAnotherRoute(error)) throw error;
      return viaOrbio<T>(method, params);
    }
  }
  try {
    return await viaOrbio<T>(method, params);
  } catch {
    return direct<T>(method, params, retry);
  }
}
