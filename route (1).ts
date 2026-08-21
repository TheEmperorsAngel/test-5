import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { TIMEZONE, TTL } from "@/lib/config";
import { resolveLocation } from "@/lib/geo";
import { fetchHistory } from "@/lib/providers/open-meteo-history";
import { apiCacheHeaders, NO_CACHE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const location = await resolveLocation();
    const { value, storedAt, stale } = await cached("history:era5", TTL.history, () =>
      fetchHistory(location.latitude, location.longitude, TIMEZONE),
    );
    return NextResponse.json(
      { ...value, retrievedAt: new Date(storedAt).toISOString(), stale },
      { headers: apiCacheHeaders(3600) },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "error" },
      { status: 503, headers: NO_CACHE },
    );
  }
}
