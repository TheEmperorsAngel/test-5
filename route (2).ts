import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { METAREA_SECTORS, TTL } from "@/lib/config";
import { fetchMeteoromarinha } from "@/lib/providers/marinha";
import { apiCacheHeaders, NO_CACHE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const horizon = new URL(request.url).searchParams.get("horizon") === "48h" ? "48h" : "24h";
  try {
    const { value, storedAt, stale } = await cached(`bulletin:${horizon}`, TTL.alerts, () =>
      fetchMeteoromarinha(horizon),
    );
    return NextResponse.json(
      { ...value, sector: METAREA_SECTORS, retrievedAt: new Date(storedAt).toISOString(), stale },
      { headers: apiCacheHeaders(300) },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "error" },
      { status: 503, headers: NO_CACHE },
    );
  }
}
