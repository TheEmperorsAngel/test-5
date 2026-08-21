import { AREA_BBOX, SOURCE_URLS } from "../config";
import { fetchJson } from "../fetcher";
import { isOffshore } from "../geo";
import type { GridField, GridPoint } from "../types";
import { towardsToUV, toUV } from "../units";
import { toInstant } from "../format";

type PointResponse = {
  latitude: number;
  longitude: number;
  hourly?: Record<string, Array<number | null> | string[]>;
};

export type GridSeries = {
  cols: number;
  rows: number;
  times: string[];
  coords: { lat: number; lon: number }[];
  /** variable -> point index -> hourly values */
  values: Record<string, Array<Array<number | null>>>;
  mask: boolean[];
};

export type GridVariable =
  | "wind"
  | "wind_gusts"
  | "temperature"
  | "precipitation"
  | "cloud_cover"
  | "pressure"
  | "wave"
  | "swell"
  | "sst"
  | "current";

export const ATMOSPHERE_LEVELS = ["10m", "850hPa", "700hPa", "500hPa"] as const;
export type AtmosphereLevel = (typeof ATMOSPHERE_LEVELS)[number];

const GRID_COLS = 12;
const GRID_ROWS = 8;

function buildCoords(marineOnly: boolean) {
  const coords: { lat: number; lon: number }[] = [];
  const mask: boolean[] = [];
  const lonStep = (AREA_BBOX.east - AREA_BBOX.west) / (GRID_COLS - 1);
  const latStep = (AREA_BBOX.north - AREA_BBOX.south) / (GRID_ROWS - 1);
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const lat = Number((AREA_BBOX.north - row * latStep).toFixed(3));
      const lon = Number((AREA_BBOX.west + col * lonStep).toFixed(3));
      const usable = marineOnly ? isOffshore(lat, lon) : true;
      coords.push({ lat, lon });
      mask.push(usable);
    }
  }
  return { coords, mask };
}

function variablesFor(variable: GridVariable, level: AtmosphereLevel): string[] {
  switch (variable) {
    case "wind":
      return level === "10m"
        ? ["wind_speed_10m", "wind_direction_10m"]
        : [`wind_speed_${level}`, `wind_direction_${level}`];
    case "wind_gusts":
      return ["wind_gusts_10m"];
    case "temperature":
      return level === "10m" ? ["temperature_2m"] : [`temperature_${level}`];
    case "precipitation":
      return ["precipitation"];
    case "cloud_cover":
      return ["cloud_cover"];
    case "pressure":
      return ["pressure_msl"];
    case "wave":
      return ["wave_height", "wave_direction"];
    case "swell":
      return ["swell_wave_height", "swell_wave_direction"];
    case "sst":
      return ["sea_surface_temperature"];
    case "current":
      return ["ocean_current_velocity", "ocean_current_direction"];
  }
}

const MARINE_VARIABLES: GridVariable[] = ["wave", "swell", "sst", "current"];

export async function fetchGridSeries(
  variable: GridVariable,
  level: AtmosphereLevel,
  timezone: string,
  forecastDays = 4,
): Promise<GridSeries> {
  const marine = MARINE_VARIABLES.includes(variable);
  const { coords, mask } = buildCoords(marine);
  const active = coords.filter((_, index) => mask[index]);
  if (active.length === 0) throw new Error("No usable grid points for this variable");

  const params = new URLSearchParams({
    latitude: active.map((c) => c.lat).join(","),
    longitude: active.map((c) => c.lon).join(","),
    hourly: variablesFor(variable, level).join(","),
    timezone,
    forecast_days: String(forecastDays),
    timeformat: "iso8601",
  });
  if (!marine) params.set("wind_speed_unit", "ms");
  if (marine) params.set("cell_selection", "sea");

  const base = marine ? SOURCE_URLS.openMeteoMarine : SOURCE_URLS.openMeteoWeather;
  const payload = await fetchJson<PointResponse[] | PointResponse>(
    `${base}?${params.toString()}`,
    {
      sourceId: marine ? "open-meteo-marine-grid" : "open-meteo-weather-grid",
      sourceLabel: marine ? "Open-Meteo — Grade marinha" : "Open-Meteo — Grade atmosférica",
      sourceUrl: base,
      timeoutMs: 20000,
      retries: 1,
    },
  );

  const list = Array.isArray(payload) ? payload : [payload];
  const gridOffset = Number((list[0] as { utc_offset_seconds?: number })?.utc_offset_seconds ?? 0);
  const times =
    (list[0]?.hourly?.time as string[] | undefined)?.map(
      (value) => toInstant(String(value), gridOffset) ?? String(value),
    ) ?? [];
  const names = variablesFor(variable, level);
  const values: Record<string, Array<Array<number | null>>> = {};
  for (const name of names) values[name] = [];

  let activeIndex = 0;
  for (let index = 0; index < coords.length; index += 1) {
    if (!mask[index]) {
      for (const name of names) values[name].push([]);
      continue;
    }
    const point = list[activeIndex];
    activeIndex += 1;
    for (const name of names) {
      const series = point?.hourly?.[name];
      values[name].push(
        Array.isArray(series)
          ? (series as Array<number | null>).map((item) =>
              typeof item === "number" && Number.isFinite(item) ? item : null,
            )
          : [],
      );
    }
  }

  return { cols: GRID_COLS, rows: GRID_ROWS, times, coords, values, mask };
}

const UNITS: Record<GridVariable, string> = {
  wind: "m/s",
  wind_gusts: "km/h",
  temperature: "°C",
  precipitation: "mm",
  cloud_cover: "%",
  pressure: "hPa",
  wave: "m",
  swell: "m",
  sst: "°C",
  current: "m/s",
};

/**
 * Index of the hour closest to now inside the model series.
 * The series starts at local midnight, so a raw index would label 00:00 as
 * "now" — the map must always slice from the current hour forward.
 */
export function nowIndex(times: string[]): number {
  const now = Date.now();
  let best = 0;
  let smallest = Number.POSITIVE_INFINITY;
  for (let index = 0; index < times.length; index += 1) {
    const distance = Math.abs(new Date(times[index]).getTime() - now);
    if (distance < smallest) {
      smallest = distance;
      best = index;
    }
  }
  return best;
}

export function sliceGrid(
  series: GridSeries,
  variable: GridVariable,
  level: AtmosphereLevel,
  timeIndex: number,
): GridField {
  const names = variablesFor(variable, level);
  const vector = names.length === 2;
  const points: (GridPoint | null)[] = series.coords.map((coord, index) => {
    if (!series.mask[index]) return null;
    if (vector) {
      const speed = series.values[names[0]]?.[index]?.[timeIndex] ?? null;
      const direction = series.values[names[1]]?.[index]?.[timeIndex] ?? null;
      if (speed == null || direction == null) return null;
      const components =
        variable === "current"
          ? towardsToUV(speed, direction)
          : toUV(speed, direction);
      return { lat: coord.lat, lon: coord.lon, ...components, value: speed };
    }
    const value = series.values[names[0]]?.[index]?.[timeIndex] ?? null;
    if (value == null) return null;
    return { lat: coord.lat, lon: coord.lon, value };
  });

  return {
    variable,
    unit: UNITS[variable],
    kind: vector ? "vector" : "scalar",
    time: series.times[timeIndex] ?? series.times[0] ?? new Date().toISOString(),
    bbox: AREA_BBOX,
    cols: series.cols,
    rows: series.rows,
    points,
    level: ["wind", "temperature"].includes(variable) ? level : undefined,
  };
}
