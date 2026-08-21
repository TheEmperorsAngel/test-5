import { SOURCE_URLS } from "../config";
import { fetchJson } from "../fetcher";
import { toInstant } from "../format";
import type {
  ForecastDay,
  ForecastHour,
  MarineObservation,
  WeatherObservation,
} from "../types";

type Numeric = number | null;
type Series = Record<string, Array<number | null> | string[]>;

export type OpenMeteoResponse = {
  latitude: number;
  longitude: number;
  timezone: string;
  utc_offset_seconds: number;
  elevation?: number;
  generationtime_ms?: number;
  current?: Record<string, number | string | null>;
  current_units?: Record<string, string>;
  hourly?: Series;
  daily?: Series;
};

function num(value: unknown): Numeric {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function arr(series: Series | undefined, key: string): Array<number | null> {
  const value = series?.[key];
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === "number" && Number.isFinite(item) ? item : null));
}

function times(series: Series | undefined): string[] {
  const value = series?.time;
  return Array.isArray(value) ? (value as string[]).map(String) : [];
}

/**
 * Requests a variable list and, if the upstream model rejects one of the
 * optional variables, retries with the core list. Nothing is invented when a
 * variable is unavailable — it simply stays null and is reported as missing.
 */
async function requestWithFallback(
  base: string,
  params: URLSearchParams,
  optional: { key: string; full: string; core: string },
  sourceId: string,
  sourceLabel: string,
): Promise<{ json: OpenMeteoResponse; degradedVariables: string[] }> {
  const full = new URLSearchParams(params);
  full.set(optional.key, optional.full);
  try {
    const json = await fetchJson<OpenMeteoResponse>(`${base}?${full.toString()}`, {
      sourceId,
      sourceLabel,
      sourceUrl: base,
      timeoutMs: 12000,
      retries: 1,
    });
    return { json, degradedVariables: [] };
  } catch (error) {
    const core = new URLSearchParams(params);
    core.set(optional.key, optional.core);
    const json = await fetchJson<OpenMeteoResponse>(`${base}?${core.toString()}`, {
      sourceId,
      sourceLabel,
      sourceUrl: base,
      timeoutMs: 12000,
      retries: 1,
    });
    const missing = optional.full
      .split(",")
      .filter((variable) => !optional.core.split(",").includes(variable));
    void error;
    return { json, degradedVariables: missing };
  }
}

const HOURLY_FULL = [
  "temperature_2m",
  "relative_humidity_2m",
  "dew_point_2m",
  "apparent_temperature",
  "precipitation_probability",
  "precipitation",
  "rain",
  "showers",
  "weather_code",
  "pressure_msl",
  "cloud_cover",
  "visibility",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "uv_index",
  "shortwave_radiation",
  "is_day",
  "cape",
  "lifted_index",
].join(",");

const HOURLY_CORE = [
  "temperature_2m",
  "relative_humidity_2m",
  "dew_point_2m",
  "apparent_temperature",
  "precipitation_probability",
  "precipitation",
  "rain",
  "showers",
  "weather_code",
  "pressure_msl",
  "cloud_cover",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "is_day",
].join(",");

const DAILY = [
  "weather_code",
  "temperature_2m_max",
  "temperature_2m_min",
  "apparent_temperature_max",
  "apparent_temperature_min",
  "sunrise",
  "sunset",
  "daylight_duration",
  "sunshine_duration",
  "uv_index_max",
  "precipitation_sum",
  "rain_sum",
  "precipitation_hours",
  "precipitation_probability_max",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
  "wind_direction_10m_dominant",
  "shortwave_radiation_sum",
].join(",");

const CURRENT = [
  "temperature_2m",
  "relative_humidity_2m",
  "apparent_temperature",
  "is_day",
  "precipitation",
  "rain",
  "showers",
  "weather_code",
  "cloud_cover",
  "pressure_msl",
  "surface_pressure",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
].join(",");

export type WeatherBundle = {
  current: WeatherObservation;
  hourly: ForecastHour[];
  daily: ForecastDay[];
  degradedVariables: string[];
  timezone: string;
  latitude: number;
  longitude: number;
};

export async function fetchWeatherBundle(
  latitude: number,
  longitude: number,
  timezone: string,
  forecastDays = 16,
): Promise<WeatherBundle> {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    timezone,
    forecast_days: String(forecastDays),
    past_days: "1",
    current: CURRENT,
    daily: DAILY,
    wind_speed_unit: "kmh",
    timeformat: "iso8601",
  });

  const { json, degradedVariables } = await requestWithFallback(
    SOURCE_URLS.openMeteoWeather,
    params,
    { key: "hourly", full: HOURLY_FULL, core: HOURLY_CORE },
    "open-meteo-weather",
    "Open-Meteo — Previsão do tempo",
  );

  const offset = Number(json.utc_offset_seconds ?? 0);
  const hourlyTimes = times(json.hourly).map((t) => toInstant(t, offset) ?? t);
  const hourly: ForecastHour[] = hourlyTimes.map((time, index) => ({
    time,
    temperature: arr(json.hourly, "temperature_2m")[index] ?? null,
    apparentTemperature: arr(json.hourly, "apparent_temperature")[index] ?? null,
    humidity: arr(json.hourly, "relative_humidity_2m")[index] ?? null,
    dewPoint: arr(json.hourly, "dew_point_2m")[index] ?? null,
    pressure: arr(json.hourly, "pressure_msl")[index] ?? null,
    precipitation: arr(json.hourly, "precipitation")[index] ?? null,
    precipitationProbability: arr(json.hourly, "precipitation_probability")[index] ?? null,
    rain: arr(json.hourly, "rain")[index] ?? null,
    showers: arr(json.hourly, "showers")[index] ?? null,
    weatherCode: arr(json.hourly, "weather_code")[index] ?? null,
    cloudCover: arr(json.hourly, "cloud_cover")[index] ?? null,
    visibility: arr(json.hourly, "visibility")[index] ?? null,
    windSpeed: arr(json.hourly, "wind_speed_10m")[index] ?? null,
    windDirection: arr(json.hourly, "wind_direction_10m")[index] ?? null,
    windGust: arr(json.hourly, "wind_gusts_10m")[index] ?? null,
    uvIndex: arr(json.hourly, "uv_index")[index] ?? null,
    shortwaveRadiation: arr(json.hourly, "shortwave_radiation")[index] ?? null,
    cape: arr(json.hourly, "cape")[index] ?? null,
    liftedIndex: arr(json.hourly, "lifted_index")[index] ?? null,
    isDay: arr(json.hourly, "is_day")[index] === 1,
  }));

  const dailyDates = times(json.daily);
  const sunrise = (json.daily?.sunrise as string[] | undefined) ?? [];
  const sunset = (json.daily?.sunset as string[] | undefined) ?? [];
  const daily: ForecastDay[] = dailyDates.map((date, index) => ({
    date,
    weatherCode: arr(json.daily, "weather_code")[index] ?? null,
    tempMax: arr(json.daily, "temperature_2m_max")[index] ?? null,
    tempMin: arr(json.daily, "temperature_2m_min")[index] ?? null,
    apparentMax: arr(json.daily, "apparent_temperature_max")[index] ?? null,
    apparentMin: arr(json.daily, "apparent_temperature_min")[index] ?? null,
    precipitationSum: arr(json.daily, "precipitation_sum")[index] ?? null,
    rainSum: arr(json.daily, "rain_sum")[index] ?? null,
    precipitationHours: arr(json.daily, "precipitation_hours")[index] ?? null,
    precipitationProbabilityMax:
      arr(json.daily, "precipitation_probability_max")[index] ?? null,
    windSpeedMax: arr(json.daily, "wind_speed_10m_max")[index] ?? null,
    windGustMax: arr(json.daily, "wind_gusts_10m_max")[index] ?? null,
    windDirectionDominant: arr(json.daily, "wind_direction_10m_dominant")[index] ?? null,
    uvIndexMax: arr(json.daily, "uv_index_max")[index] ?? null,
    sunshineDuration: arr(json.daily, "sunshine_duration")[index] ?? null,
    daylightDuration: arr(json.daily, "daylight_duration")[index] ?? null,
    shortwaveRadiationSum: arr(json.daily, "shortwave_radiation_sum")[index] ?? null,
    sunrise: toInstant(sunrise[index] ?? null, offset),
    sunset: toInstant(sunset[index] ?? null, offset),
  }));

  const currentTime =
    toInstant(json.current?.time ? String(json.current.time) : null, offset) ??
    new Date().toISOString();
  const nowIndex = nearestHourIndex(hourly, currentTime);
  const nowHour = nowIndex >= 0 ? hourly[nowIndex] : undefined;
  const previousHour = nowIndex >= 3 ? hourly[nowIndex - 3] : undefined;

  const current: WeatherObservation = {
    time: currentTime,
    temperature: num(json.current?.temperature_2m),
    apparentTemperature: num(json.current?.apparent_temperature),
    humidity: num(json.current?.relative_humidity_2m),
    dewPoint: nowHour?.dewPoint ?? null,
    pressure: num(json.current?.pressure_msl) ?? num(json.current?.surface_pressure),
    pressureTrend3h:
      previousHour?.pressure != null && num(json.current?.pressure_msl) != null
        ? (num(json.current?.pressure_msl) as number) - previousHour.pressure
        : null,
    precipitation: num(json.current?.precipitation),
    rain: num(json.current?.rain),
    showers: num(json.current?.showers),
    weatherCode: num(json.current?.weather_code),
    cloudCover: num(json.current?.cloud_cover),
    visibility: nowHour?.visibility ?? null,
    windSpeed: num(json.current?.wind_speed_10m),
    windDirection: num(json.current?.wind_direction_10m),
    windGust: num(json.current?.wind_gusts_10m),
    uvIndex: nowHour?.uvIndex ?? null,
    shortwaveRadiation: nowHour?.shortwaveRadiation ?? null,
    isDay: num(json.current?.is_day) === 1,
    cape: nowHour?.cape ?? null,
  };

  return {
    current,
    hourly,
    daily,
    degradedVariables,
    timezone: json.timezone ?? timezone,
    latitude: json.latitude,
    longitude: json.longitude,
  };
}

export function nearestHourIndex(hours: { time: string }[], reference: string): number {
  if (hours.length === 0) return -1;
  const target = new Date(reference).getTime();
  let best = 0;
  let bestDelta = Number.POSITIVE_INFINITY;
  hours.forEach((hour, index) => {
    const delta = Math.abs(new Date(hour.time).getTime() - target);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = index;
    }
  });
  return best;
}

const MARINE_FULL = [
  "wave_height",
  "wave_direction",
  "wave_period",
  "wind_wave_height",
  "wind_wave_direction",
  "wind_wave_period",
  "swell_wave_height",
  "swell_wave_direction",
  "swell_wave_period",
  "secondary_swell_wave_height",
  "secondary_swell_wave_direction",
  "secondary_swell_wave_period",
  "sea_surface_temperature",
  "ocean_current_velocity",
  "ocean_current_direction",
  "sea_level_height_msl",
].join(",");

const MARINE_CORE = [
  "wave_height",
  "wave_direction",
  "wave_period",
  "wind_wave_height",
  "wind_wave_direction",
  "swell_wave_height",
  "swell_wave_direction",
  "swell_wave_period",
].join(",");

export type MarineBundle = {
  current: MarineObservation;
  hourly: MarineObservation[];
  degradedVariables: string[];
};

function marineAt(series: Series | undefined, index: number, time: string): MarineObservation {
  return {
    time,
    waveHeight: arr(series, "wave_height")[index] ?? null,
    waveDirection: arr(series, "wave_direction")[index] ?? null,
    wavePeriod: arr(series, "wave_period")[index] ?? null,
    windWaveHeight: arr(series, "wind_wave_height")[index] ?? null,
    windWaveDirection: arr(series, "wind_wave_direction")[index] ?? null,
    windWavePeriod: arr(series, "wind_wave_period")[index] ?? null,
    swellHeight: arr(series, "swell_wave_height")[index] ?? null,
    swellDirection: arr(series, "swell_wave_direction")[index] ?? null,
    swellPeriod: arr(series, "swell_wave_period")[index] ?? null,
    secondarySwellHeight: arr(series, "secondary_swell_wave_height")[index] ?? null,
    secondarySwellDirection: arr(series, "secondary_swell_wave_direction")[index] ?? null,
    secondarySwellPeriod: arr(series, "secondary_swell_wave_period")[index] ?? null,
    seaSurfaceTemperature: arr(series, "sea_surface_temperature")[index] ?? null,
    oceanCurrentVelocity: arr(series, "ocean_current_velocity")[index] ?? null,
    oceanCurrentDirection: arr(series, "ocean_current_direction")[index] ?? null,
    seaLevelHeightMsl: arr(series, "sea_level_height_msl")[index] ?? null,
  };
}

export async function fetchMarineBundle(
  latitude: number,
  longitude: number,
  timezone: string,
  forecastDays = 7,
): Promise<MarineBundle> {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    timezone,
    forecast_days: String(forecastDays),
    timeformat: "iso8601",
    cell_selection: "sea",
  });

  const { json, degradedVariables } = await requestWithFallback(
    SOURCE_URLS.openMeteoMarine,
    params,
    { key: "hourly", full: MARINE_FULL, core: MARINE_CORE },
    "open-meteo-marine",
    "Open-Meteo — Modelo marinho",
  );

  const marineOffset = Number(json.utc_offset_seconds ?? 0);
  const hourlyTimes = times(json.hourly).map((t) => toInstant(t, marineOffset) ?? t);
  const hourly = hourlyTimes.map((time, index) => marineAt(json.hourly, index, time));
  const nowIndex = nearestHourIndex(hourly, new Date().toISOString());
  const current = nowIndex >= 0 ? hourly[nowIndex] : marineAt(undefined, 0, new Date().toISOString());

  return { current, hourly, degradedVariables };
}
