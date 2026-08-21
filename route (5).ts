import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { FRESHNESS, SOURCE_URLS, TIMEZONE, TTL } from "@/lib/config";
import { freshnessFrom } from "@/lib/freshness";
import { resolveLocation } from "@/lib/geo";
import { fetchMarineBundle, fetchWeatherBundle } from "@/lib/providers/open-meteo";
import { apiCacheHeaders, NO_CACHE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const days = Math.min(16, Math.max(1, Number(url.searchParams.get("days") ?? 16) || 16));
  try {
    const location = await resolveLocation();
    const [weather, marine] = await Promise.allSettled([
      cached(`weather:full:${days}`, TTL.weather, () =>
        fetchWeatherBundle(location.latitude, location.longitude, TIMEZONE, days),
      ),
      cached("marine:full", TTL.marine, () =>
        fetchMarineBundle(location.latitude, location.longitude, TIMEZONE, 7),
      ),
    ]);

    return NextResponse.json(
      {
        location,
        weather:
          weather.status === "fulfilled"
            ? {
                ok: true,
                data: weather.value.value,
                freshness: freshnessFrom(weather.value.storedAt, FRESHNESS.weather),
                retrievedAt: new Date(weather.value.storedAt).toISOString(),
                source: "Open-Meteo",
                sourceUrl: SOURCE_URLS.openMeteoWeather,
                stale: weather.value.stale,
              }
            : { ok: false, data: null, error: String(weather.reason) },
        marine:
          marine.status === "fulfilled"
            ? {
                ok: true,
                data: marine.value.value,
                freshness: freshnessFrom(marine.value.storedAt, FRESHNESS.marine),
                retrievedAt: new Date(marine.value.storedAt).toISOString(),
                source: "Open-Meteo Marine",
                sourceUrl: SOURCE_URLS.openMeteoMarine,
                stale: marine.value.stale,
              }
            : { ok: false, data: null, error: String(marine.reason) },
      },
      { headers: apiCacheHeaders(300) },
    );
  } catch (error) {
    return NextResponse.json(
      { error: "forecast_unavailable", message: error instanceof Error ? error.message : "error" },
      { status: 503, headers: NO_CACHE },
    );
  }
}
