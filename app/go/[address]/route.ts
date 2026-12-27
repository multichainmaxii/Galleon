import { isAddress, TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from "@/lib/address";
import { rpc } from "@/lib/rpc";

/** Sends an address to the right counter: tokens to the assay office, everything else to the counting house. */
export async function GET(_request: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  let counter = "vault";
  if (isAddress(address)) {
    try {
      const info = await rpc<{ value: { owner: string } | null }>("getAccountInfo", [address, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }]);
      const owner = info.value?.owner;
      if (owner === TOKEN_PROGRAM || owner === TOKEN_2022_PROGRAM) counter = "assay";
    } catch {
      /* the counting house will report the trouble itself */
    }
  }
  return new Response(null, { status: 307, headers: { location: `/${counter}/${encodeURIComponent(address)}`, "cache-control": "no-store" } });
}
