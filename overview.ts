import { cached } from "../cache";
import { FRESHNESS, METAREA_SECTORS, TIMEZONE, TTL } from "../config";
import { envelope, failedEnvelope, freshnessFrom } from "../freshness";
import { resolveLocation } from "../geo";
import { beachDayScore } from "../indicators/beach-score";
import { clearDayIndicator } from "../indicators/clear-day";
import { coastalStatus } from "../indicators/coastal-status";
import { marineConditions } from "../indicators/marine-level";
import { windRisk, waveRisk } from "../indicators/risk";
import { rainArrival, stormRisk } from "../indicators/storm-risk";
import { fetchCivilDefenceNotices } from "../providers/defesa-civil";
import { fetchCptec, type CptecBundle } from "../providers/cptec";
import { fetchInmetAlerts } from "../providers/inmet";
import {
  fetchMeteoromarinha,
  fetchNavyWarnings,
  type MeteoromarinhaBulletin,
} from "../providers/marinha";
import {
  fetchMarineBundle,
  fetchWeatherBundle,
  nearestHourIndex,
  type MarineBundle,
  type WeatherBundle,
} from "../providers/open-meteo";
import { getStatuses } from "../source-status";
import { sunMoonFor } from "../sun-moon";
import { SOURCE_URLS } from "../config";
import type { Envelope, OfficialAlert } from "../types";

export type RainBucket = {
  hours: number;
  label: string;
  totalMm: number | null;
  maxProbability: number | null;
};

function rainBuckets(hours: WeatherBundle["hourly"]): RainBucket[] {
  const now = Date.now();
  const spans = [1, 3, 6, 12, 24, 48, 168];
  return spans.map((span) => {
    const slice = hours.filter((hour) => {
      const time = new Date(hour.time).getTime();
      return time >= now - 1800000 && time <= now + span * 3600000;
    });
    if (slice.length === 0) {
      return { hours: span, label: `${span}h`, totalMm: null, maxProbability: null };
    }
    const total = slice.reduce((sum, hour) => sum + (hour.precipitation ?? 0), 0);
    const probabilities = slice
      .map((hour) => hour.precipitationProbability)
      .filter((value): value is number => value != null);
    return {
      hours: span,
      label: span >= 168 ? "7d" : `${span}h`,
      totalMm: Number(total.toFixed(1)),
      maxProbability: probabilities.length ? Math.max(...probabilities) : null,
    };
  });
}

export async function buildOverview() {
  const location = await resolveLocation();
  const generatedAt = new Date().toISOString();

  const weatherTask = cached("weather:main", TTL.weather, () =>
    fetchWeatherBundle(location.latitude, location.longitude, TIMEZONE, 16),
  );
  const marineTask = cached("marine:main", TTL.marine, () =>
    fetchMarineBundle(location.latitude, location.longitude, TIMEZONE, 7),
  );
  const navyTask = cached("alerts:navy", TTL.alerts, fetchNavyWarnings);
  const bulletinTask = cached("alerts:meteoromarinha", TTL.alerts, () => fetchMeteoromarinha("24h"));
  const inmetTask = cached("alerts:inmet", TTL.alerts, fetchInmetAlerts);
  const civilTask = cached("alerts:civil", TTL.alerts, fetchCivilDefenceNotices);
  const cptecTask = cached("forecast:cptec", TTL.weather, fetchCptec);

  const [weatherResult, marineResult, navyResult, bulletinResult, inmetResult, civilResult, cptecResult] =
    await Promise.allSettled([
      weatherTask,
      marineTask,
      navyTask,
      bulletinTask,
      inmetTask,
      civilTask,
      cptecTask,
    ]);

  const weather: Envelope<WeatherBundle> =
    weatherResult.status === "fulfilled"
      ? envelope(weatherResult.value.value, {
          dataClass: "forecast",
          source: "Open-Meteo (multi-modelo, seleção automática)",
          sourceUrl: SOURCE_URLS.openMeteoWeather,
          retrievedAt: new Date(weatherResult.value.storedAt).toISOString(),
          observedAt: weatherResult.value.value.current.time,
          model: "best_match (ECMWF/ICON/GFS conforme a região)",
          nextUpdateAt: new Date(weatherResult.value.storedAt + TTL.weather * 1000).toISOString(),
          stale: weatherResult.value.stale,
        }, freshnessFrom(weatherResult.value.storedAt, FRESHNESS.weather))
      : failedEnvelope("Open-Meteo", SOURCE_URLS.openMeteoWeather, weatherResult.reason);

  const marine: Envelope<MarineBundle> =
    marineResult.status === "fulfilled"
      ? envelope(marineResult.value.value, {
          dataClass: "model-derived",
          source: "Open-Meteo Marine (modelo global de ondas)",
          sourceUrl: SOURCE_URLS.openMeteoMarine,
          retrievedAt: new Date(marineResult.value.storedAt).toISOString(),
          model: "MFWAM / GWAM conforme disponibilidade",
          nextUpdateAt: new Date(marineResult.value.storedAt + TTL.marine * 1000).toISOString(),
          stale: marineResult.value.stale,
        }, freshnessFrom(marineResult.value.storedAt, FRESHNESS.marine))
      : failedEnvelope("Open-Meteo Marine", SOURCE_URLS.openMeteoMarine, marineResult.reason, "model-derived");

  const alerts: OfficialAlert[] = [];
  const alertSources: { id: string; label: string; ok: boolean; error?: string }[] = [];

  if (navyResult.status === "fulfilled") {
    alerts.push(...navyResult.value.value.alerts);
    alertSources.push({ id: "marinha", label: "Marinha do Brasil — CHM", ok: true });
  } else {
    alertSources.push({
      id: "marinha",
      label: "Marinha do Brasil — CHM",
      ok: false,
      error: String(navyResult.reason instanceof Error ? navyResult.reason.message : navyResult.reason),
    });
  }

  if (inmetResult.status === "fulfilled") {
    alerts.push(...inmetResult.value.value);
    alertSources.push({ id: "inmet", label: "INMET", ok: true });
  } else {
    alertSources.push({
      id: "inmet",
      label: "INMET",
      ok: false,
      error: String(inmetResult.reason instanceof Error ? inmetResult.reason.message : inmetResult.reason),
    });
  }

  if (civilResult.status === "fulfilled") {
    alerts.push(...civilResult.value.value);
    alertSources.push({ id: "defesa-civil", label: "Defesa Civil / Prefeitura", ok: true });
  } else {
    alertSources.push({
      id: "defesa-civil",
      label: "Defesa Civil / Prefeitura",
      ok: false,
      error: String(civilResult.reason instanceof Error ? civilResult.reason.message : civilResult.reason),
    });
  }

  const localAlerts = alerts.filter((alert) => alert.appliesLocally);
  const otherAlerts = alerts.filter((alert) => !alert.appliesLocally);

  const weatherData = weather.data;
  const marineData = marine.data;
  const hourly = weatherData?.hourly ?? [];
  const nowIndex = hourly.length ? nearestHourIndex(hourly, new Date().toISOString()) : -1;
  const currentHour = nowIndex >= 0 ? hourly[nowIndex] : null;

  const storm = stormRisk(hourly, localAlerts);
  const sea = marineConditions(marineData?.current ?? null, currentHour);
  const beach = beachDayScore({
    hour: currentHour,
    marine: marineData?.current ?? null,
    alerts: localAlerts,
  });
  const status = coastalStatus(
    localAlerts,
    storm,
    sea,
    Boolean(weatherData) || Boolean(marineData) || alertSources.some((item) => item.ok),
  );

  const today = weatherData?.daily.find((day) => day.date === new Date().toISOString().slice(0, 10));
  const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const tomorrow = weatherData?.daily.find((day) => day.date === tomorrowDate);

  const clearToday = clearDayIndicator(
    hourly,
    new Date().toISOString().slice(0, 10),
    today?.sunshineDuration ?? null,
    today?.daylightDuration ?? null,
  );
  const clearTomorrow = clearDayIndicator(
    hourly,
    tomorrowDate,
    tomorrow?.sunshineDuration ?? null,
    tomorrow?.daylightDuration ?? null,
  );

  const bulletin: MeteoromarinhaBulletin | null =
    bulletinResult.status === "fulfilled" ? bulletinResult.value.value : null;
  const cptec: CptecBundle | null = cptecResult.status === "fulfilled" ? cptecResult.value.value : null;

  const horizonHours = 72;
  const trimmedHourly = hourly.filter((hour) => {
    const time = new Date(hour.time).getTime();
    return time >= Date.now() - 3 * 3600000 && time <= Date.now() + horizonHours * 3600000;
  });
  const trimmedMarine = (marineData?.hourly ?? []).filter((hour) => {
    const time = new Date(hour.time).getTime();
    return time >= Date.now() - 3 * 3600000 && time <= Date.now() + horizonHours * 3600000;
  });

  return {
    generatedAt,
    location: { ...location, timezone: TIMEZONE, sector: METAREA_SECTORS },
    status,
    alerts: {
      local: localAlerts.sort((a, b) => a.tier - b.tier),
      other: otherAlerts.slice(0, 12),
      sources: alertSources,
      retrievedAt: generatedAt,
    },
    weather: {
      ...weather,
      data: weatherData
        ? {
            current: weatherData.current,
            hourly: trimmedHourly,
            daily: weatherData.daily,
            degradedVariables: weatherData.degradedVariables,
          }
        : null,
    },
    marine: {
      ...marine,
      data: marineData ? { current: marineData.current, hourly: trimmedMarine } : null,
    },
    indicators: {
      status,
      storm,
      sea,
      beach,
      clearToday,
      clearTomorrow,
      wind: windRisk(hourly),
      wave: waveRisk(marineData?.hourly ?? []),
      rainArrival: rainArrival(hourly),
    },
    rain: rainBuckets(hourly),
    sunMoon: sunMoonFor(location.latitude, location.longitude),
    navyBulletin: bulletin,
    cptec,
    sources: getStatuses(),
  };
}

export type Overview = Awaited<ReturnType<typeof buildOverview>>;
