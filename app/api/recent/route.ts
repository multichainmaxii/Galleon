import { headlines } from "@/lib/recent";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(headlines(), { headers: { "cache-control": "no-store" } });
}
