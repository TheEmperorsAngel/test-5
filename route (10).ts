import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { TTL } from "@/lib/config";
import { fetchRadarCatalogue } from "@/lib/providers/rainviewer";
import { apiCacheHeaders, NO_CACHE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

/** Radar mosaic frame catalogue. Tiles themselves are fetched by the map. */
export async function GET() {
  try {
    const { value, storedAt, stale } = await cached("radar:catalogue", TTL.radar, fetchRadarCatalogue);
    return NextResponse.json(
      { ...value, retrievedAt: new Date(storedAt).toISOString(), stale },
      { headers: apiCacheHeaders(120) },
    );
  } catch (error) {
    return NextResponse.json(
      { frames: [], error: error instanceof Error ? error.message : "error" },
      { status: 503, headers: NO_CACHE },
    );
  }
}
