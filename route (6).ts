import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { FRESHNESS, TTL } from "@/lib/config";
import { freshnessFrom } from "@/lib/freshness";
import { fetchNews } from "@/lib/providers/news";
import { apiCacheHeaders, NO_CACHE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { value, storedAt, stale } = await cached("news:region", TTL.news, () => fetchNews(24));
    return NextResponse.json(
      {
        ...value,
        retrievedAt: new Date(storedAt).toISOString(),
        freshness: freshnessFrom(storedAt, FRESHNESS.news),
        stale,
      },
      { headers: apiCacheHeaders(900) },
    );
  } catch (error) {
    return NextResponse.json(
      { items: [], feedsOk: [], feedsFailed: [], error: String(error) },
      { status: 503, headers: NO_CACHE },
    );
  }
}
