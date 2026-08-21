import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { FRESHNESS, TTL } from "@/lib/config";
import { freshnessFrom } from "@/lib/freshness";
import { fetchEvents } from "@/lib/providers/news";
import { apiCacheHeaders } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { value, storedAt, stale } = await cached("events:region", TTL.events, () =>
      fetchEvents(20),
    );
    return NextResponse.json(
      {
        ...value,
        retrievedAt: new Date(storedAt).toISOString(),
        freshness: freshnessFrom(storedAt, FRESHNESS.events),
        stale,
      },
      { headers: apiCacheHeaders(1800) },
    );
  } catch (error) {
    return NextResponse.json({ items: [], feedsFailed: [], error: String(error) }, { status: 503 });
  }
}
