import { clamp } from "../units";
import type { ForecastHour, Indicator, IndicatorFactor, OfficialAlert } from "../types";

export type StormWindow = {
  startsAt: string | null;
  endsAt: string | null;
  durationHours: number | null;
  primaryHazard: { pt: string; en: string } | null;
};

export type StormRisk = Indicator & { window: StormWindow };

const HORIZON_HOURS = 24;

/**
 * Storm risk from the next 24 forecast hours. Deliberately probabilistic:
 * the app never states that a severe storm will happen.
 */
export function stormRisk(hours: ForecastHour[], alerts: OfficialAlert[]): StormRisk {
  const now = Date.now();
  const window = hours
    .filter((hour) => {
      const time = new Date(hour.time).getTime();
      return time >= now - 3600000 && time <= now + HORIZON_HOURS * 3600000;
    })
    .slice(0, HORIZON_HOURS + 1);

  const factors: IndicatorFactor[] = [];
  const missing: string[] = [];
  if (window.length === 0) {
    return {
      id: "storm-risk",
      label: { pt: "Risco de tempestade", en: "Storm risk" },
      score: null,
      level: { pt: "Sem dados", en: "No data" },
      summary: {
        pt: "Previsão horária indisponível — o risco de tempestade não pôde ser calculado.",
        en: "Hourly forecast unavailable — storm risk could not be computed.",
      },
      factors: [],
      method: {
        pt: "Combina probabilidade e intensidade de precipitação, CAPE, índice de levantamento, rajadas, horas com código de trovoada e queda de pressão.",
        en: "Combines precipitation probability and intensity, CAPE, lifted index, gusts, thunderstorm-coded hours and pressure fall.",
      },
      dataClass: "app-calculated",
      inputsMissing: ["hourly"],
      window: { startsAt: null, endsAt: null, durationHours: null, primaryHazard: null },
    };
  }

  const maxProbability = window.length
    ? Math.max(...window.map((hour) => hour.precipitationProbability ?? 0))
    : 0;
  const maxIntensity = window.length
    ? Math.max(...window.map((hour) => hour.precipitation ?? 0))
    : 0;
  const maxCape = window.some((hour) => hour.cape != null)
    ? Math.max(...window.map((hour) => hour.cape ?? 0))
    : null;
  const minLifted = window.some((hour) => hour.liftedIndex != null)
    ? Math.min(...window.map((hour) => hour.liftedIndex ?? 99))
    : null;
  const maxGust = window.length ? Math.max(...window.map((hour) => hour.windGust ?? 0)) : 0;
  const stormHours = window.filter((hour) => (hour.weatherCode ?? 0) >= 95);
  const pressures = window.map((hour) => hour.pressure).filter((value): value is number => value != null);
  const pressureDrop = pressures.length > 3 ? Math.min(...pressures) - pressures[0] : null;

  if (maxCape == null) missing.push("cape");
  if (minLifted == null) missing.push("lifted_index");

  let score = 0;
  score += clamp(maxProbability * 0.35, 0, 35);
  score += clamp(maxIntensity * 6, 0, 18);
  if (maxCape != null) score += clamp((maxCape / 2500) * 20, 0, 20);
  if (minLifted != null && minLifted < 0) score += clamp(Math.abs(minLifted) * 2.5, 0, 12);
  score += clamp((maxGust - 30) * 0.5, 0, 10);
  score += clamp(stormHours.length * 4, 0, 12);
  if (pressureDrop != null && pressureDrop < -2) score += clamp(Math.abs(pressureDrop) * 1.5, 0, 8);

  factors.push({
    label: { pt: "Probabilidade máxima de precipitação (24 h)", en: "Peak precipitation probability (24 h)" },
    value: `${Math.round(maxProbability)}%`,
    impact: maxProbability > 60 ? "negative" : "neutral",
    weight: 0.35,
  });
  factors.push({
    label: { pt: "Intensidade horária máxima", en: "Peak hourly intensity" },
    value: `${maxIntensity.toFixed(1)} mm/h`,
    impact: maxIntensity > 8 ? "negative" : "neutral",
    weight: 0.18,
  });
  if (maxCape != null) {
    factors.push({
      label: { pt: "CAPE máximo (energia convectiva)", en: "Peak CAPE (convective energy)" },
      value: `${Math.round(maxCape)} J/kg`,
      impact: maxCape > 1500 ? "negative" : "neutral",
      weight: 0.2,
    });
  }
  if (minLifted != null) {
    factors.push({
      label: { pt: "Lifted index mínimo", en: "Minimum lifted index" },
      value: minLifted.toFixed(1),
      impact: minLifted < -2 ? "negative" : "neutral",
      weight: 0.12,
    });
  }
  factors.push({
    label: { pt: "Rajada máxima prevista", en: "Peak forecast gust" },
    value: `${Math.round(maxGust)} km/h`,
    impact: maxGust > 50 ? "negative" : "neutral",
    weight: 0.1,
  });
  if (pressureDrop != null) {
    factors.push({
      label: { pt: "Variação de pressão no período", en: "Pressure change over the period" },
      value: `${pressureDrop.toFixed(1)} hPa`,
      impact: pressureDrop < -3 ? "negative" : "neutral",
      weight: 0.08,
    });
  }

  const officialStorm = alerts.find(
    (alert) =>
      alert.appliesLocally &&
      /trovoada|tempestade|chuva|temporal|ciclone/i.test(`${alert.title} ${alert.type}`),
  );
  if (officialStorm) {
    score = Math.max(score, officialStorm.severity === "extreme" ? 90 : officialStorm.severity === "severe" ? 75 : 60);
    factors.push({
      label: { pt: "Aviso oficial em vigor", en: "Official warning in force" },
      value: officialStorm.title,
      impact: "negative",
      weight: 1,
    });
  }

  const finalScore = Math.round(clamp(score, 0, 100));
  const first = stormHours[0] ?? window.find((hour) => (hour.precipitationProbability ?? 0) >= 60);
  const last = [...stormHours].pop() ?? first;
  const durationHours =
    first && last
      ? Math.max(1, Math.round((new Date(last.time).getTime() - new Date(first.time).getTime()) / 3600000) + 1)
      : null;

  const hazard: { pt: string; en: string } | null =
    stormHours.length > 0
      ? { pt: "Trovoadas com rajadas", en: "Thunderstorms with gusts" }
      : maxIntensity > 8
        ? { pt: "Chuva forte", en: "Heavy rain" }
        : maxGust > 55
          ? { pt: "Rajadas de vento", en: "Wind gusts" }
          : maxProbability > 60
            ? { pt: "Chuva persistente", en: "Persistent rain" }
            : null;

  const level =
    finalScore >= 70
      ? { pt: "Alto", en: "High" }
      : finalScore >= 45
        ? { pt: "Moderado", en: "Moderate" }
        : finalScore >= 20
          ? { pt: "Baixo", en: "Low" }
          : { pt: "Muito baixo", en: "Very low" };

  return {
    id: "storm-risk",
    label: { pt: "Risco de tempestade (24 h)", en: "Storm risk (24 h)" },
    score: finalScore,
    level,
    summary: {
      pt: hazard
        ? `Principal ameaça: ${hazard.pt.toLowerCase()}.`
        : "Sem sinal relevante de convecção nas próximas 24 horas.",
      en: hazard
        ? `Primary hazard: ${hazard.en.toLowerCase()}.`
        : "No relevant convective signal in the next 24 hours.",
    },
    factors,
    method: {
      pt: "Pontuação somada: probabilidade de precipitação (até 35), intensidade horária (18), CAPE (20), lifted index (12), rajadas (10), horas com código de trovoada (12), queda de pressão (8). Avisos oficiais elevam o valor mínimo.",
      en: "Additive score: precipitation probability (up to 35), hourly intensity (18), CAPE (20), lifted index (12), gusts (10), thunderstorm-coded hours (12), pressure fall (8). Official warnings raise the floor.",
    },
    dataClass: "app-calculated",
    inputsMissing: missing,
    window: {
      startsAt: first?.time ?? null,
      endsAt: last?.time ?? null,
      durationHours,
      primaryHazard: hazard,
    },
  };
}

export type RainArrival = {
  startsAt: string | null;
  probability: number | null;
  expectedMm: number | null;
  minutesAway: number | null;
};

/** First hour in the next 12 h where measurable rain is expected. */
export function rainArrival(hours: ForecastHour[]): RainArrival {
  const now = Date.now();
  const upcoming = hours.filter((hour) => {
    const time = new Date(hour.time).getTime();
    return time >= now && time <= now + 12 * 3600000;
  });
  const hit = upcoming.find(
    (hour) => (hour.precipitation ?? 0) >= 0.2 || (hour.precipitationProbability ?? 0) >= 60,
  );
  if (!hit) return { startsAt: null, probability: null, expectedMm: null, minutesAway: null };
  return {
    startsAt: hit.time,
    probability: hit.precipitationProbability,
    expectedMm: hit.precipitation,
    minutesAway: Math.round((new Date(hit.time).getTime() - now) / 60000),
  };
}
