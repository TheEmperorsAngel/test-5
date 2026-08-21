import { COAST_FACING_DEG } from "../config";
import { isOnshore } from "../geo";
import { degToCompass } from "../units";
import type { ForecastHour, Indicator, IndicatorFactor, MarineObservation } from "../types";

/** Condições do Mar: Calmo / Moderado / Agitado / Muito Agitado. */
export function marineConditions(
  marine: MarineObservation | null,
  hour: ForecastHour | null,
): Indicator {
  const factors: IndicatorFactor[] = [];
  const missing: string[] = [];

  const waveHeight = marine?.waveHeight ?? null;
  const period = marine?.wavePeriod ?? null;
  const swellHeight = marine?.swellHeight ?? null;
  const swellDirection = marine?.swellDirection ?? null;
  const wind = hour?.windSpeed ?? null;
  const windWave = marine?.windWaveHeight ?? null;

  if (waveHeight == null) missing.push("wave_height");
  if (period == null) missing.push("wave_period");
  if (swellHeight == null) missing.push("swell_height");
  if (wind == null) missing.push("wind_speed");

  let points = 0;

  if (waveHeight != null) {
    points += waveHeight < 0.7 ? 0 : waveHeight < 1.3 ? 1 : waveHeight < 2 ? 2 : waveHeight < 3 ? 3 : 4;
    factors.push({
      label: { pt: "Altura significativa", en: "Significant wave height" },
      value: `${waveHeight.toFixed(1)} m`,
      impact: waveHeight < 1 ? "positive" : waveHeight > 2 ? "negative" : "neutral",
      weight: 0.4,
    });
  }

  if (swellHeight != null) {
    points += swellHeight < 0.8 ? 0 : swellHeight < 1.5 ? 1 : swellHeight < 2.5 ? 2 : 3;
    factors.push({
      label: { pt: "Ondulação (swell)", en: "Swell" },
      value: `${swellHeight.toFixed(1)} m ${degToCompass(swellDirection)}${
        marine?.swellPeriod != null ? ` · ${marine.swellPeriod.toFixed(0)} s` : ""
      }`,
      impact: swellHeight < 1 ? "positive" : swellHeight > 2 ? "negative" : "neutral",
      weight: 0.25,
    });
  }

  if (period != null) {
    // Long period swell carries much more energy at the shoreline.
    points += period >= 12 ? 1 : 0;
    factors.push({
      label: { pt: "Período de pico", en: "Peak period" },
      value: `${period.toFixed(0)} s`,
      impact: period >= 12 ? "negative" : "neutral",
      weight: 0.15,
    });
  }

  if (wind != null) {
    points += wind < 20 ? 0 : wind < 35 ? 1 : 2;
    const onshore =
      hour?.windDirection != null ? isOnshore(hour.windDirection, COAST_FACING_DEG) : null;
    factors.push({
      label: { pt: "Vento na superfície", en: "Surface wind" },
      value: `${Math.round(wind)} km/h ${degToCompass(hour?.windDirection ?? null)}${
        onshore == null ? "" : onshore ? " (onshore)" : " (offshore)"
      }`,
      impact: wind < 18 ? "positive" : wind > 32 ? "negative" : "neutral",
      weight: 0.15,
    });
  }

  if (windWave != null) {
    factors.push({
      label: { pt: "Vaga de vento", en: "Wind wave" },
      value: `${windWave.toFixed(1)} m`,
      impact: windWave > 1.2 ? "negative" : "neutral",
      weight: 0.05,
    });
  }

  const level =
    waveHeight == null
      ? { pt: "Sem dados", en: "No data" }
      : points <= 1
        ? { pt: "Calmo", en: "Calm" }
        : points <= 3
          ? { pt: "Moderado", en: "Moderate" }
          : points <= 6
            ? { pt: "Agitado", en: "Rough" }
            : { pt: "Muito agitado", en: "Very rough" };

  return {
    id: "marine-level",
    label: { pt: "Condições do mar", en: "Sea conditions" },
    score: waveHeight == null ? null : Math.min(100, points * 12),
    level,
    summary: {
      pt:
        waveHeight == null
          ? "Modelo marinho indisponível no momento."
          : `Classificação a partir de ${factors.length} variáveis do modelo de ondas.`,
      en:
        waveHeight == null
          ? "Marine model unavailable right now."
          : `Classified from ${factors.length} wave-model variables.`,
    },
    factors,
    method: {
      pt: "Soma de pontos: altura significativa (0–4), swell (0–3), período ≥12 s (+1), vento (0–2). Calmo ≤1, Moderado ≤3, Agitado ≤6, Muito agitado acima disso.",
      en: "Point sum: significant height (0–4), swell (0–3), period ≥12 s (+1), wind (0–2). Calm ≤1, Moderate ≤3, Rough ≤6, Very rough above that.",
    },
    dataClass: "model-derived",
    inputsMissing: missing,
  };
}
