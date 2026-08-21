/** Normalised internal data model. Providers are adapters onto these types. */

export type DataClass =
  | "observed"
  | "forecast"
  | "official-alert"
  | "model-derived"
  | "app-calculated";

export type Provenance = {
  /** How this data point must be read. */
  dataClass: DataClass;
  /** Human readable source name. */
  source: string;
  /** Link to the source. */
  sourceUrl: string;
  /** When the value was retrieved by this app (ISO). */
  retrievedAt: string;
  /** When the source itself last updated, if known (ISO). */
  observedAt?: string;
  /** Model run / forecast reference time, if known (ISO). */
  modelRun?: string;
  /** Model name, if known. */
  model?: string;
  /** When the next update is expected (ISO). */
  nextUpdateAt?: string;
  /** True if the payload comes from the last-good cache after a failure. */
  stale?: boolean;
  /** Present when the provider failed entirely. */
  error?: string;
};

export type Freshness = "fresh" | "aging" | "stale" | "unavailable";

export type Envelope<T> = {
  ok: boolean;
  data: T | null;
  provenance: Provenance;
  freshness: Freshness;
};

export type WeatherObservation = {
  time: string;
  temperature: number | null;
  apparentTemperature: number | null;
  humidity: number | null;
  dewPoint: number | null;
  pressure: number | null;
  pressureTrend3h: number | null;
  precipitation: number | null;
  rain: number | null;
  showers: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  visibility: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGust: number | null;
  uvIndex: number | null;
  shortwaveRadiation: number | null;
  isDay: boolean | null;
  cape: number | null;
};

export type ForecastHour = {
  time: string;
  temperature: number | null;
  apparentTemperature: number | null;
  humidity: number | null;
  dewPoint: number | null;
  pressure: number | null;
  precipitation: number | null;
  precipitationProbability: number | null;
  rain: number | null;
  showers: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  visibility: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGust: number | null;
  uvIndex: number | null;
  shortwaveRadiation: number | null;
  cape: number | null;
  liftedIndex: number | null;
  isDay: boolean | null;
};

export type ForecastDay = {
  date: string;
  weatherCode: number | null;
  tempMax: number | null;
  tempMin: number | null;
  apparentMax: number | null;
  apparentMin: number | null;
  precipitationSum: number | null;
  rainSum: number | null;
  precipitationHours: number | null;
  precipitationProbabilityMax: number | null;
  windSpeedMax: number | null;
  windGustMax: number | null;
  windDirectionDominant: number | null;
  uvIndexMax: number | null;
  sunshineDuration: number | null;
  daylightDuration: number | null;
  shortwaveRadiationSum: number | null;
  sunrise: string | null;
  sunset: string | null;
};

export type MarineObservation = {
  time: string;
  waveHeight: number | null;
  waveDirection: number | null;
  wavePeriod: number | null;
  windWaveHeight: number | null;
  windWaveDirection: number | null;
  windWavePeriod: number | null;
  swellHeight: number | null;
  swellDirection: number | null;
  swellPeriod: number | null;
  secondarySwellHeight: number | null;
  secondarySwellDirection: number | null;
  secondarySwellPeriod: number | null;
  seaSurfaceTemperature: number | null;
  oceanCurrentVelocity: number | null;
  oceanCurrentDirection: number | null;
  seaLevelHeightMsl: number | null;
};

export type AlertSeverity = "minor" | "moderate" | "severe" | "extreme" | "unknown";

export type AlertAuthority =
  | "defesa-civil"
  | "marinha"
  | "inmet"
  | "cptec"
  | "prefeitura"
  | "other";

export type OfficialAlert = {
  id: string;
  authority: AlertAuthority;
  authorityLabel: string;
  /** Priority tier from the alert hierarchy — 1 is highest. */
  tier: number;
  type: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  startsAt: string | null;
  endsAt: string | null;
  issuedAt: string | null;
  areas: string[];
  /** Whether this app judged the alert to apply to Bertioga/Riviera. */
  appliesLocally: boolean;
  /** Why the app judged it local — shown to the user. */
  localityReason: string;
  recommendedAction?: string;
  link: string;
  geometry?: GeoJSON.Polygon | GeoJSON.MultiPolygon | null;
};

export type NewsCategory =
  | "weather"
  | "ocean"
  | "traffic"
  | "emergency"
  | "environment"
  | "beaches"
  | "events"
  | "infrastructure"
  | "public-safety"
  | "tourism"
  | "general";

export type NewsItem = {
  id: string;
  title: string;
  publisher: string;
  publisherPriority: number;
  publishedAt: string | null;
  summary: string;
  category: NewsCategory;
  link: string;
  geoRelevance: "riviera" | "bertioga" | "baixada-santista" | "litoral-sp" | "regional";
};

export type EventItem = {
  id: string;
  title: string;
  location: string | null;
  startsAt: string | null;
  startTimeLabel: string | null;
  category: string;
  distanceKm: number | null;
  source: string;
  link: string;
};

export type DataSourceStatus = {
  id: string;
  label: string;
  url: string;
  state: "online" | "degraded" | "offline" | "unknown";
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  responseTimeMs: number | null;
  lastError: string | null;
  successCount: number;
  errorCount: number;
};

export type GridPoint = {
  lat: number;
  lon: number;
  /** u/v components for vector fields (m/s), value for scalar fields. */
  u?: number;
  v?: number;
  value?: number;
};

export type GridField = {
  variable: string;
  unit: string;
  kind: "vector" | "scalar";
  time: string;
  bbox: { west: number; east: number; south: number; north: number };
  cols: number;
  rows: number;
  /** Row-major, north -> south, west -> east. Nulls for missing points. */
  points: (GridPoint | null)[];
  level?: string;
};

export type Localized = { pt: string; en: string };

export type IndicatorFactor = {
  label: Localized;
  value: string;
  impact: "positive" | "negative" | "neutral";
  weight: number;
};

export type Indicator = {
  id: string;
  label: Localized;
  score: number | null;
  level: Localized;
  summary: Localized;
  factors: IndicatorFactor[];
  method: Localized;
  dataClass: DataClass;
  inputsMissing: string[];
};

export type CoastalStatus = {
  level: "normal" | "attention" | "elevated" | "severe";
  /**
   * False when neither observations nor forecasts were available: a green
   * "Normal" must never be shown just because every provider was silent.
   */
  dataAvailable: boolean;
  label: Localized;
  reason: Localized;
  drivenBy: "official-alert" | "model" | "calculated";
  overrides: string[];
};
