import { beaufort, clamp, degToCompass, kmhToKnots } from "../units";
import type { ForecastHour, Indicator, MarineObservation } from "../types";

/** Wind risk over the next 24 h, anchored on the Beaufort thresholds the Marinha uses. */
export function windRisk(hours: ForecastHour[]): Indicator {
  const now = Date.now();
  const window = hours.filter((hour) => {
    const time = new Date(hour.time).getTime();
    return time >= now && time <= now + 24 * 3600000;
  });
  if (window.length === 0) {
    return {
      id: "wind-risk",
      label: { pt: "Risco de vento (24 h)", en: "Wind risk (24 h)" },
      score: null,
      level: { pt: "Sem dados", en: "No data" },
      summary: {
        pt: "Previsão horária de vento indisponível.",
        en: "Hourly wind forecast unavailable.",
      },
      factors: [],
      method: {
        pt: "Escala Beaufort da velocidade máxima prevista em 24 h, com acréscimo pelas rajadas acima de 40 km/h.",
        en: "Beaufort scale of the maximum forecast speed over 24 h, plus a term for gusts above 40 km/h.",
      },
      dataClass: "app-calculated",
      inputsMissing: ["hourly"],
    };
  }
  const maxSpeed = window.length ? Math.max(...window.map((hour) => hour.windSpeed ?? 0)) : 0;
  const maxGust = window.length ? Math.max(...window.map((hour) => hour.windGust ?? 0)) : 0;
  const force = beaufort(maxSpeed) ?? 0;
  const score = Math.round(clamp(maxSpeed * 1.1 + Math.max(0, maxGust - 40) * 0.9, 0, 100));

  const level =
    force >= 8 || maxGust >= 75
      ? { pt: "Alto", en: "High" }
      : force >= 7 || maxGust >= 60
        ? { pt: "Elevado", en: "Elevated" }
        : force >= 5 || maxGust >= 45
          ? { pt: "Moderado", en: "Moderate" }
          : { pt: "Baixo", en: "Low" };

  return {
    id: "wind-risk",
    label: { pt: "Risco de vento (24 h)", en: "Wind risk (24 h)" },
    score,
    level,
    summary: {
      pt: `Máxima prevista ${Math.round(maxSpeed)} km/h (${(kmhToKnots(maxSpeed) ?? 0).toFixed(0)} nós), força ${force} Beaufort.`,
      en: `Forecast maximum ${Math.round(maxSpeed)} km/h (${(kmhToKnots(maxSpeed) ?? 0).toFixed(0)} kn), Beaufort force ${force}.`,
    },
    factors: [
      {
        label: { pt: "Vento sustentado máximo", en: "Peak sustained wind" },
        value: `${Math.round(maxSpeed)} km/h`,
        impact: maxSpeed > 40 ? "negative" : "neutral",
        weight: 0.6,
      },
      {
        label: { pt: "Rajada máxima", en: "Peak gust" },
        value: `${Math.round(maxGust)} km/h`,
        impact: maxGust > 60 ? "negative" : "neutral",
        weight: 0.4,
      },
    ],
    method: {
      pt: "Vento sustentado máximo previsto (60%) e rajada máxima (40%) nas próximas 24 h, classificados pela escala Beaufort — o mesmo limiar (força 7) que a Marinha usa para aviso de vento forte.",
      en: "Peak sustained wind (60%) and peak gust (40%) over the next 24 h, classified on the Beaufort scale — the same force-7 threshold the Brazilian Navy uses for strong-wind warnings.",
    },
    dataClass: "app-calculated",
    inputsMissing: window.length === 0 ? ["hourly"] : [],
  };
}

/** Wave risk over the next 24 h, anchored on the ressaca threshold (2.5 m). */
export function waveRisk(marineHours: MarineObservation[]): Indicator {
  const now = Date.now();
  const window = marineHours.filter((hour) => {
    const time = new Date(hour.time).getTime();
    return time >= now && time <= now + 24 * 3600000;
  });
  const values = window
    .map((hour) => hour.waveHeight)
    .filter((value): value is number => value != null);
  if (values.length === 0) {
    return {
      id: "wave-risk",
      label: { pt: "Risco de ondas (24 h)", en: "Wave risk (24 h)" },
      score: null,
      level: { pt: "Sem dados", en: "No data" },
      summary: { pt: "Modelo marinho indisponível.", en: "Marine model unavailable." },
      factors: [],
      method: {
        pt: "Altura significativa máxima prevista nas próximas 24 h, comparada ao limiar de ressaca (2,5 m) usado pela Marinha.",
        en: "Peak significant wave height in the next 24 h, compared with the 2.5 m ressaca threshold used by the Brazilian Navy.",
      },
      dataClass: "model-derived",
      inputsMissing: ["wave_height"],
    };
  }
  const maxHeight = Math.max(...values);
  const peak = window.find((hour) => hour.waveHeight === maxHeight);
  const level =
    maxHeight >= 3
      ? { pt: "Alto", en: "High" }
      : maxHeight >= 2.5
        ? { pt: "Elevado", en: "Elevated" }
        : maxHeight >= 1.8
          ? { pt: "Moderado", en: "Moderate" }
          : { pt: "Baixo", en: "Low" };

  return {
    id: "wave-risk",
    label: { pt: "Risco de ondas (24 h)", en: "Wave risk (24 h)" },
    score: Math.round(clamp((maxHeight / 4) * 100, 0, 100)),
    level,
    summary: {
      pt: `Pico previsto de ${maxHeight.toFixed(1)} m${
        peak?.waveDirection != null ? ` de ${degToCompass(peak.waveDirection)}` : ""
      }. Limiar de ressaca da Marinha: 2,5 m.`,
      en: `Forecast peak of ${maxHeight.toFixed(1)} m${
        peak?.waveDirection != null ? ` from ${degToCompass(peak.waveDirection)}` : ""
      }. Navy ressaca threshold: 2.5 m.`,
    },
    factors: [
      {
        label: { pt: "Altura significativa máxima", en: "Peak significant height" },
        value: `${maxHeight.toFixed(1)} m`,
        impact: maxHeight >= 2.5 ? "negative" : "neutral",
        weight: 1,
      },
    ],
    method: {
      pt: "Altura significativa máxima prevista nas próximas 24 h, comparada ao limiar de ressaca (2,5 m) usado pela Marinha.",
      en: "Peak significant wave height in the next 24 h, compared with the 2.5 m ressaca threshold used by the Brazilian Navy.",
    },
    dataClass: "model-derived",
    inputsMissing: [],
  };
}
