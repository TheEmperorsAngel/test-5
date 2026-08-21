const COMPASS_16 = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
];

export function degToCompass(deg: number | null | undefined): string {
  if (deg == null || Number.isNaN(deg)) return "—";
  const index = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return COMPASS_16[index];
}

export function kmhToKnots(kmh: number | null | undefined): number | null {
  return kmh == null ? null : kmh / 1.852;
}

export function msToKmh(ms: number | null | undefined): number | null {
  return ms == null ? null : ms * 3.6;
}

/** Beaufort force from wind speed in km/h (used by Marinha thresholds). */
export function beaufort(kmh: number | null | undefined): number | null {
  if (kmh == null) return null;
  const limits = [1, 5, 11, 19, 28, 38, 49, 61, 74, 88, 102, 117];
  for (let i = 0; i < limits.length; i += 1) {
    if (kmh < limits[i]) return i;
  }
  return 12;
}

export function round(value: number | null | undefined, digits = 1): number | null {
  if (value == null || Number.isNaN(value)) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Converts speed + direction-from (meteorological) into u/v components. */
export function toUV(speed: number, directionFromDeg: number): { u: number; v: number } {
  const rad = (directionFromDeg * Math.PI) / 180;
  return { u: -speed * Math.sin(rad), v: -speed * Math.cos(rad) };
}

/** Converts an ocean current heading-towards into u/v components. */
export function towardsToUV(speed: number, directionToDeg: number): { u: number; v: number } {
  const rad = (directionToDeg * Math.PI) / 180;
  return { u: speed * Math.sin(rad), v: speed * Math.cos(rad) };
}

export const WMO_CODES: Record<number, { pt: string; en: string; icon: string }> = {
  0: { pt: "Céu limpo", en: "Clear sky", icon: "sun" },
  1: { pt: "Predominantemente limpo", en: "Mainly clear", icon: "sun" },
  2: { pt: "Parcialmente nublado", en: "Partly cloudy", icon: "cloud-sun" },
  3: { pt: "Encoberto", en: "Overcast", icon: "cloud" },
  45: { pt: "Nevoeiro", en: "Fog", icon: "fog" },
  48: { pt: "Nevoeiro com geada", en: "Depositing rime fog", icon: "fog" },
  51: { pt: "Garoa fraca", en: "Light drizzle", icon: "drizzle" },
  53: { pt: "Garoa moderada", en: "Moderate drizzle", icon: "drizzle" },
  55: { pt: "Garoa forte", en: "Dense drizzle", icon: "drizzle" },
  56: { pt: "Garoa congelante", en: "Freezing drizzle", icon: "drizzle" },
  57: { pt: "Garoa congelante forte", en: "Dense freezing drizzle", icon: "drizzle" },
  61: { pt: "Chuva fraca", en: "Slight rain", icon: "rain" },
  63: { pt: "Chuva moderada", en: "Moderate rain", icon: "rain" },
  65: { pt: "Chuva forte", en: "Heavy rain", icon: "rain" },
  66: { pt: "Chuva congelante", en: "Freezing rain", icon: "rain" },
  67: { pt: "Chuva congelante forte", en: "Heavy freezing rain", icon: "rain" },
  71: { pt: "Neve fraca", en: "Slight snow", icon: "snow" },
  73: { pt: "Neve moderada", en: "Moderate snow", icon: "snow" },
  75: { pt: "Neve forte", en: "Heavy snow", icon: "snow" },
  77: { pt: "Grãos de neve", en: "Snow grains", icon: "snow" },
  80: { pt: "Pancadas fracas", en: "Slight showers", icon: "showers" },
  81: { pt: "Pancadas moderadas", en: "Moderate showers", icon: "showers" },
  82: { pt: "Pancadas fortes", en: "Violent showers", icon: "showers" },
  85: { pt: "Pancadas de neve", en: "Snow showers", icon: "snow" },
  86: { pt: "Pancadas de neve fortes", en: "Heavy snow showers", icon: "snow" },
  95: { pt: "Trovoada", en: "Thunderstorm", icon: "storm" },
  96: { pt: "Trovoada com granizo", en: "Thunderstorm with hail", icon: "storm" },
  99: { pt: "Trovoada com granizo forte", en: "Thunderstorm with heavy hail", icon: "storm" },
};

export function weatherCodeLabel(code: number | null | undefined, lang: "pt" | "en"): string {
  if (code == null) return "—";
  const entry = WMO_CODES[code];
  if (!entry) return lang === "pt" ? "Condição indefinida" : "Unknown condition";
  return lang === "pt" ? entry.pt : entry.en;
}

export function weatherIcon(code: number | null | undefined): string {
  if (code == null) return "cloud";
  return WMO_CODES[code]?.icon ?? "cloud";
}
