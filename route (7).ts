import { NextResponse } from "next/server";
import { z } from "zod";
import { cached } from "@/lib/cache";
import { FRESHNESS, TIMEZONE, TTL } from "@/lib/config";
import { freshnessFrom } from "@/lib/freshness";
import {
  ATMOSPHERE_LEVELS,
  fetchGridSeries,
  nowIndex,
  sliceGrid,
  type AtmosphereLevel,
  type GridVariable,
} from "@/lib/providers/open-meteo-grid";
import { apiCacheHeaders, NO_CACHE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

const schema = z.object({
  variable: z.enum([
    "wind",
    "wind_gusts",
    "temperature",
    "precipitation",
    "cloud_cover",
    "pressure",
    "wave",
    "swell",
    "sst",
    "current",
  ]),
  level: z.enum(ATMOSPHERE_LEVELS).default("10m"),
  t: z.coerce.number().int().min(0).max(95).default(0),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = schema.safeParse({
    variable: url.searchParams.get("variable") ?? "wind",
    level: url.searchParams.get("level") ?? "10m",
    t: url.searchParams.get("t") ?? 0,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_parameters" }, { status: 400 });
  }

  const variable = parsed.data.variable as GridVariable;
  const level = parsed.data.level as AtmosphereLevel;

  try {
    const { value, storedAt, stale } = await cached(
      `grid:${variable}:${level}`,
      TTL.grid,
      () => fetchGridSeries(variable, level, TIMEZONE, 4),
    );
    // `t` is an offset in hours from now, not an absolute index into the series.
    const start = nowIndex(value.times);
    const timeIndex = Math.min(start + parsed.data.t, Math.max(0, value.times.length - 1));
    const field = sliceGrid(value, variable, level, timeIndex);
    return NextResponse.json(
      {
        field,
        times: value.times,
        timeIndex,
        freshness: freshnessFrom(storedAt, FRESHNESS.grid),
        retrievedAt: new Date(storedAt).toISOString(),
        stale,
        source: ["wave", "swell", "sst", "current"].includes(variable)
          ? "Open-Meteo Marine (grade de modelo)"
          : "Open-Meteo (grade de modelo)",
        dataClass: "model-derived",
        note:
          variable === "current"
            ? "Correntes oceânicas de modelo global têm precisão limitada junto à costa. Não use para navegação."
            : undefined,
      },
      { headers: apiCacheHeaders(600) },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "grid_unavailable",
        message: error instanceof Error ? error.message : "error",
      },
      { status: 503, headers: NO_CACHE },
    );
  }
}
