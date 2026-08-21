import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { TIMEZONE, TTL } from "@/lib/config";
import { resolveLocation } from "@/lib/geo";
import { forecastConfidence } from "@/lib/indicators/coastal-status";
import { fetchModelComparison } from "@/lib/providers/open-meteo-models";
import { apiCacheHeaders, NO_CACHE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const location = await resolveLocation();
    const { value, storedAt, stale } = await cached("models:comparison", TTL.models, () =>
      fetchModelComparison(location.latitude, location.longitude, TIMEZONE, 5),
    );
    const confidence = forecastConfidence(value.rows.map((row) => row.agreement));
    return NextResponse.json(
      { ...value, confidence, retrievedAt: new Date(storedAt).toISOString(), stale },
      { headers: apiCacheHeaders(1800) },
    );
  } catch (error) {
    return NextResponse.json(
      { rows: [], models: [], error: error instanceof Error ? error.message : "error" },
      { status: 503, headers: NO_CACHE },
    );
  }
}
