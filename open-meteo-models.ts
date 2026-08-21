import { SOURCE_URLS } from "../config";
import { fetchJson } from "../fetcher";

export const COMPARISON_MODELS = [
  { id: "ecmwf_ifs025", label: "ECMWF IFS 0.25°" },
  { id: "gfs_seamless", label: "NOAA GFS" },
  { id: "icon_seamless", label: "DWD ICON" },
] as const;

export type ModelDayComparison = {
  date: string;
  variable: "temperature" | "precipitation" | "wind";
  unit: string;
  values: { model: string; label: string; value: number | null }[];
  spread: number | null;
  agreement: "high" | "medium" | "low" | "unknown";
};

type MultiModelResponse = {
  daily?: Record<string, Array<number | null> | string[]>;
};

const VARIABLE_MAP = {
  temperature: { key: "temperature_2m_max", unit: "°C", highSpread: 2, mediumSpread: 4 },
  precipitation: { key: "precipitation_sum", unit: "mm", highSpread: 2, mediumSpread: 8 },
  wind: { key: "wind_speed_10m_max", unit: "km/h", highSpread: 6, mediumSpread: 14 },
} as const;

export async function fetchModelComparison(
  latitude: number,
  longitude: number,
  timezone: string,
  days = 5,
): Promise<{ rows: ModelDayComparison[]; models: string[] }> {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    timezone,
    forecast_days: String(days),
    daily: "temperature_2m_max,precipitation_sum,wind_speed_10m_max",
    models: COMPARISON_MODELS.map((model) => model.id).join(","),
    wind_speed_unit: "kmh",
  });

  const json = await fetchJson<MultiModelResponse>(
    `${SOURCE_URLS.openMeteoWeather}?${params.toString()}`,
    {
      sourceId: "open-meteo-models",
      sourceLabel: "Open-Meteo — Comparação de modelos",
      sourceUrl: SOURCE_URLS.openMeteoWeather,
      timeoutMs: 15000,
    },
  );

  const dates = (json.daily?.time as string[] | undefined)?.map(String) ?? [];
  const rows: ModelDayComparison[] = [];

  for (const [variable, config] of Object.entries(VARIABLE_MAP)) {
    dates.forEach((date, index) => {
      const values = COMPARISON_MODELS.map((model) => {
        const series = json.daily?.[`${config.key}_${model.id}`];
        const value = Array.isArray(series) ? series[index] : null;
        return {
          model: model.id,
          label: model.label,
          value: typeof value === "number" && Number.isFinite(value) ? value : null,
        };
      });
      const numeric = values
        .map((item) => item.value)
        .filter((value): value is number => value != null);
      const spread = numeric.length >= 2 ? Math.max(...numeric) - Math.min(...numeric) : null;
      const agreement =
        spread == null
          ? ("unknown" as const)
          : spread <= config.highSpread
            ? ("high" as const)
            : spread <= config.mediumSpread
              ? ("medium" as const)
              : ("low" as const);
      rows.push({
        date,
        variable: variable as ModelDayComparison["variable"],
        unit: config.unit,
        values,
        spread: spread == null ? null : Number(spread.toFixed(1)),
        agreement,
      });
    });
  }

  return { rows, models: COMPARISON_MODELS.map((model) => model.label) };
}
