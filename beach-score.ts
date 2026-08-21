import { COAST_FACING_DEG } from "../config";
import { isOnshore } from "../geo";
import { clamp, degToCompass } from "../units";
import type {
  ForecastHour,
  Indicator,
  IndicatorFactor,
  MarineObservation,
  OfficialAlert,
} from "../types";

type Inputs = {
  hour: ForecastHour | null;
  marine: MarineObservation | null;
  alerts: OfficialAlert[];
};

/**
 * Beach Day Score — a comfort indicator, never a safety rating.
 * Official warnings cap the score, they never raise it.
 */
export function beachDayScore({ hour, marine, alerts }: Inputs): Indicator {
  const factors: IndicatorFactor[] = [];
  const missing: string[] = [];
  let total = 0;
  let weightSum = 0;

  const add = (
    weight: number,
    score: number,
    label: { pt: string; en: string },
    value: string,
  ) => {
    total += clamp(score, 0, 100) * weight;
    weightSum += weight;
    factors.push({
      label,
      value,
      impact: score >= 70 ? "positive" : score <= 40 ? "negative" : "neutral",
      weight,
    });
  };

  if (!hour) missing.push("hourly");

  if (hour?.precipitationProbability != null || hour?.precipitation != null) {
    const probability = hour.precipitationProbability ?? 0;
    const amount = hour.precipitation ?? 0;
    add(
      0.25,
      clamp(100 - probability - amount * 25, 0, 100),
      { pt: "Chuva", en: "Rain" },
      `${Math.round(probability)}% · ${amount.toFixed(1)} mm`,
    );
  } else missing.push("precipitation");

  if (hour?.cloudCover != null) {
    add(
      0.15,
      clamp(105 - hour.cloudCover, 0, 100),
      { pt: "Nebulosidade", en: "Cloud cover" },
      `${Math.round(hour.cloudCover)}%`,
    );
  } else missing.push("cloud_cover");

  const feels = hour?.apparentTemperature ?? hour?.temperature ?? null;
  if (feels != null) {
    // Comfort peaks around 27 °C on the beach.
    const score = clamp(100 - Math.abs(feels - 27) * 7, 0, 100);
    add(0.2, score, { pt: "Sensação térmica", en: "Apparent temperature" }, `${feels.toFixed(1)} °C`);
  } else missing.push("apparent_temperature");

  if (hour?.windSpeed != null) {
    const gust = hour.windGust ?? hour.windSpeed;
    const onshore =
      hour.windDirection != null ? isOnshore(hour.windDirection, COAST_FACING_DEG) : null;
    const base = clamp(100 - Math.max(0, hour.windSpeed - 12) * 3.2 - Math.max(0, gust - 30) * 1.4, 0, 100);
    add(
      0.2,
      base,
      { pt: "Vento e rajadas", en: "Wind and gusts" },
      `${Math.round(hour.windSpeed)} km/h ${degToCompass(hour.windDirection)}${
        onshore == null ? "" : onshore ? " (mar → praia)" : " (terral)"
      } · ${Math.round(gust)} km/h`,
    );
  } else missing.push("wind");

  if (hour?.uvIndex != null) {
    const score = hour.uvIndex <= 7 ? 100 : clamp(100 - (hour.uvIndex - 7) * 18, 0, 100);
    add(0.1, score, { pt: "Índice UV", en: "UV index" }, hour.uvIndex.toFixed(1));
  } else missing.push("uv_index");

  if (marine?.waveHeight != null) {
    const score = clamp(100 - Math.max(0, marine.waveHeight - 1) * 45, 0, 100);
    add(
      0.1,
      score,
      { pt: "Altura de onda", en: "Wave height" },
      `${marine.waveHeight.toFixed(1)} m`,
    );
  } else missing.push("wave_height");

  let score = weightSum > 0 ? Math.round(total / weightSum) : null;

  const relevant = alerts.filter((alert) => alert.appliesLocally);
  const caps: { severity: string; cap: number }[] = [];
  for (const alert of relevant) {
    if (alert.severity === "extreme") caps.push({ severity: alert.title, cap: 10 });
    else if (alert.severity === "severe") caps.push({ severity: alert.title, cap: 25 });
    else if (alert.severity === "moderate") caps.push({ severity: alert.title, cap: 45 });
  }
  if (score != null && caps.length > 0) {
    const cap = Math.min(...caps.map((item) => item.cap));
    if (score > cap) {
      factors.push({
        label: { pt: "Limite por aviso oficial", en: "Capped by official warning" },
        value: caps.map((item) => item.severity).join(" · "),
        impact: "negative",
        weight: 1,
      });
      score = cap;
    }
  }

  const level =
    score == null
      ? { pt: "Sem dados", en: "No data" }
      : score >= 80
        ? { pt: "Excelente", en: "Excellent" }
        : score >= 60
          ? { pt: "Bom", en: "Good" }
          : score >= 40
            ? { pt: "Regular", en: "Fair" }
            : { pt: "Desfavorável", en: "Poor" };

  const best = [...factors].filter((f) => f.impact === "positive").slice(0, 2);
  const worst = [...factors].filter((f) => f.impact === "negative").slice(0, 2);

  return {
    id: "beach-score",
    label: { pt: "Nota do dia de praia", en: "Beach day score" },
    score,
    level,
    summary: {
      pt: `A favor: ${best.map((f) => f.label.pt).join(", ") || "—"}. Contra: ${
        worst.map((f) => f.label.pt).join(", ") || "—"
      }.`,
      en: `In favour: ${best.map((f) => f.label.en).join(", ") || "—"}. Against: ${
        worst.map((f) => f.label.en).join(", ") || "—"
      }.`,
    },
    factors,
    method: {
      pt: "Média ponderada: chuva 25%, sensação térmica 20%, vento 20%, nuvens 15%, UV 10%, ondas 10%. Avisos oficiais limitam a nota (extremo ≤10, severo ≤25, moderado ≤45). Não é classificação oficial de segurança.",
      en: "Weighted mean: rain 25%, apparent temperature 20%, wind 20%, cloud 15%, UV 10%, waves 10%. Official warnings cap the score (extreme ≤10, severe ≤25, moderate ≤45). This is not an official safety rating.",
    },
    dataClass: "app-calculated",
    inputsMissing: missing,
  };
}
