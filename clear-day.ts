import { clamp } from "../units";
import type { ForecastHour, Indicator, IndicatorFactor } from "../types";

const DAY_START = 8;
const DAY_END = 18;

const METHOD = {
  pt: "Média ponderada: nuvens 30%, probabilidade de chuva 25%, acumulado 20%, insolação 15%, horas de trovoada 10%. Penalidade de até 20 pontos para visibilidade abaixo de 6 km.",
  en: "Weighted mean: cloud cover 30%, rain probability 25%, rainfall amount 20%, sunshine 15%, thunderstorm hours 10%. Up to 20-point penalty for visibility below 6 km.",
};

function noData(missing: string[]): Indicator {
  return {
    id: "clear-day",
    label: { pt: "Chance de dia aberto", en: "Clear day probability" },
    score: null,
    level: { pt: "Sem dados", en: "No data" },
    summary: {
      pt: "Dados horários insuficientes para calcular.",
      en: "Not enough hourly data to compute.",
    },
    factors: [],
    method: METHOD,
    dataClass: "app-calculated",
    inputsMissing: missing,
  };
}

function mean(values: number[]): number | null {
  const usable = values.filter((value) => Number.isFinite(value));
  if (usable.length === 0) return null;
  return usable.reduce((sum, value) => sum + value, 0) / usable.length;
}

/**
 * "Chance de Dia Aberto" — deliberately not 100 minus rain probability.
 * Weighted blend of cloud cover, precipitation probability, precipitation
 * amount, expected sunshine, thunderstorm hours and visibility.
 */
export function clearDayIndicator(
  hours: ForecastHour[],
  targetDate: string,
  sunshineDurationSeconds: number | null,
  daylightDurationSeconds: number | null,
): Indicator {
  const dayHours = hours.filter((hour) => {
    if (!hour.time.startsWith(targetDate)) return false;
    const localHour = Number(hour.time.slice(11, 13));
    return localHour >= DAY_START && localHour <= DAY_END;
  });

  const missing: string[] = [];
  if (dayHours.length === 0) {
    // No hourly data for the target day: an "open sky" score computed from
    // absent inputs would be an invented number, so report no data instead.
    return noData(["hourly"]);
  }

  const cloud = mean(dayHours.map((hour) => hour.cloudCover ?? NaN));
  const probability = dayHours.length
    ? Math.max(...dayHours.map((hour) => hour.precipitationProbability ?? 0))
    : null;
  const amount = dayHours.reduce((sum, hour) => sum + (hour.precipitation ?? 0), 0);
  const stormHours = dayHours.filter((hour) => (hour.weatherCode ?? 0) >= 95).length;
  const visibility = mean(dayHours.map((hour) => hour.visibility ?? NaN));
  const sunshineFraction =
    sunshineDurationSeconds != null && daylightDurationSeconds
      ? clamp(sunshineDurationSeconds / daylightDurationSeconds, 0, 1)
      : null;

  if (cloud == null) missing.push("cloud_cover");
  if (probability == null) missing.push("precipitation_probability");
  if (sunshineFraction == null) missing.push("sunshine_duration");
  if (visibility == null) missing.push("visibility");

  const parts: { weight: number; score: number; factor: IndicatorFactor }[] = [];

  if (cloud != null) {
    const score = clamp(100 - cloud, 0, 100);
    parts.push({
      weight: 0.3,
      score,
      factor: {
        label: { pt: "Cobertura de nuvens (média diurna)", en: "Cloud cover (daytime mean)" },
        value: `${Math.round(cloud)}%`,
        impact: cloud < 35 ? "positive" : cloud > 70 ? "negative" : "neutral",
        weight: 0.3,
      },
    });
  }

  if (probability != null) {
    const score = clamp(100 - probability, 0, 100);
    parts.push({
      weight: 0.25,
      score,
      factor: {
        label: { pt: "Probabilidade máxima de chuva", en: "Peak rain probability" },
        value: `${Math.round(probability)}%`,
        impact: probability < 25 ? "positive" : probability > 60 ? "negative" : "neutral",
        weight: 0.25,
      },
    });
  }

  const amountScore = clamp(100 - amount * 12, 0, 100);
  parts.push({
    weight: 0.2,
    score: amountScore,
    factor: {
      label: { pt: "Acumulado previsto no período diurno", en: "Forecast daytime rainfall" },
      value: `${amount.toFixed(1)} mm`,
      impact: amount < 0.5 ? "positive" : amount > 4 ? "negative" : "neutral",
      weight: 0.2,
    },
  });

  if (sunshineFraction != null) {
    const score = clamp(sunshineFraction * 100, 0, 100);
    parts.push({
      weight: 0.15,
      score,
      factor: {
        label: { pt: "Insolação prevista / duração do dia", en: "Forecast sunshine / daylight" },
        value: `${Math.round(sunshineFraction * 100)}%`,
        impact: sunshineFraction > 0.6 ? "positive" : sunshineFraction < 0.3 ? "negative" : "neutral",
        weight: 0.15,
      },
    });
  }

  const stormScore = clamp(100 - stormHours * 30, 0, 100);
  parts.push({
    weight: 0.1,
    score: stormScore,
    factor: {
      label: { pt: "Horas com trovoada prevista", en: "Hours with forecast thunderstorm" },
      value: `${stormHours} h`,
      impact: stormHours === 0 ? "positive" : "negative",
      weight: 0.1,
    },
  });

  const totalWeight = parts.reduce((sum, part) => sum + part.weight, 0);
  let score =
    totalWeight > 0
      ? parts.reduce((sum, part) => sum + part.score * part.weight, 0) / totalWeight
      : Number.NaN;

  if (visibility != null && visibility < 6000) {
    const penalty = clamp((6000 - visibility) / 100, 0, 20);
    score -= penalty;
    parts.push({
      weight: 0,
      score: 0,
      factor: {
        label: { pt: "Visibilidade reduzida (penalidade)", en: "Reduced visibility (penalty)" },
        value: `${(visibility / 1000).toFixed(1)} km`,
        impact: "negative",
        weight: 0,
      },
    });
  }

  const finalScore = Number.isFinite(score) ? Math.round(clamp(score, 0, 100)) : null;

  const level =
    finalScore == null
      ? { pt: "Sem dados", en: "No data" }
      : finalScore >= 75
        ? { pt: "Dia aberto provável", en: "Clear day likely" }
        : finalScore >= 50
          ? { pt: "Parcialmente aberto", en: "Partly clear" }
          : finalScore >= 30
            ? { pt: "Predomínio de nuvens", en: "Mostly cloudy" }
            : { pt: "Dia fechado provável", en: "Overcast day likely" };

  const positives = parts.filter((part) => part.factor.impact === "positive").length;
  const negatives = parts.filter((part) => part.factor.impact === "negative").length;

  return {
    id: "clear-day",
    label: { pt: "Chance de dia aberto", en: "Clear day probability" },
    score: finalScore,
    level,
    summary: {
      pt:
        finalScore == null
          ? "Dados horários insuficientes para calcular."
          : `${positives} fatores favoráveis e ${negatives} desfavoráveis para céu aberto entre ${DAY_START}h e ${DAY_END}h.`,
      en:
        finalScore == null
          ? "Not enough hourly data to compute."
          : `${positives} favourable and ${negatives} unfavourable factors for clear skies between ${DAY_START}:00 and ${DAY_END}:00.`,
    },
    factors: parts.map((part) => part.factor),
    method: {
      pt: "Média ponderada: nuvens 30%, probabilidade de chuva 25%, acumulado 20%, insolação 15%, horas de trovoada 10%. Penalidade de até 20 pontos para visibilidade abaixo de 6 km.",
      en: "Weighted mean: cloud cover 30%, rain probability 25%, rainfall amount 20%, sunshine 15%, thunderstorm hours 10%. Up to 20-point penalty for visibility below 6 km.",
    },
    dataClass: "app-calculated",
    inputsMissing: missing,
  };
}
