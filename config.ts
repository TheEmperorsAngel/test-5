/**
 * Riviera Coast Watch — configuration for the monitored area.
 * Coordinates are resolved at runtime by `lib/geo.ts` (geocoding);
 * the constants below are documented fallbacks, never presented as observations.
 */

export const TIMEZONE = "America/Sao_Paulo";

/** Fallback centre point, only used if geocoding fails. Clearly flagged in the UI. */
export const FALLBACK_CENTER = {
  latitude: -23.8,
  longitude: -46.0,
  label: "Riviera de São Lourenço, Bertioga, SP",
  resolved: false as const,
};

/** Monitoring bounding box: coast + offshore waters (approaching systems). */
export const AREA_BBOX = {
  west: -46.9,
  east: -45.2,
  south: -24.9,
  north: -23.4,
};

/** Map default view. */
export const MAP_VIEW = { zoom: 9.2, minZoom: 5.5, maxZoom: 16 };

/**
 * Approximate shoreline of the Bertioga arc (WSW -> ENE), used only to decide
 * which grid points are offshore. Approximation, documented in /fontes.
 */
export const COASTLINE: [number, number][] = [
  [-46.32, -23.92], // Santos/Guarujá side entrance
  [-46.19, -23.88],
  [-46.08, -23.84], // Bertioga sede
  [-45.99, -23.81], // Riviera de São Lourenço
  [-45.91, -23.79], // Itaguaré
  [-45.82, -23.78], // Guaratuba / Boracéia
  [-45.62, -23.77], // São Sebastião approach
];

/** Beach azimuth: the Riviera shoreline faces roughly SSE (~160°). */
export const COAST_FACING_DEG = 160;

/** Marinha / METAREA V sub-areas that geographically contain Bertioga. */
export const METAREA_SECTORS = {
  coastal: "CHARLIE",
  oceanic: "BRAVO",
  descriptionPt: "De Laguna até Arraial do Cabo (costeira: CHARLIE, oceânica: BRAVO)",
  descriptionEn: "From Laguna to Arraial do Cabo (coastal: CHARLIE, oceanic: BRAVO)",
};

/** Place names that make a Brazilian coastal warning relevant to Bertioga. */
export const LOCAL_KEYWORDS = [
  "bertioga",
  "riviera de sao lourenco",
  "riviera de são lourenço",
  "sao lourenco",
  "itaguare",
  "itaguaré",
  "boraceia",
  "boracéia",
  "guaratuba",
  "baixada santista",
  "santos",
  "guaruja",
  "guarujá",
  "sao vicente",
  "são vicente",
  "praia grande",
  "litoral norte",
  "litoral paulista",
  "litoral de sao paulo",
  "litoral de são paulo",
  "sao sebastiao",
  "são sebastião",
  "metropolitana de sao paulo",
  "vale do paraiba",
  "vale do paraíba",
  "sao paulo",
  "são paulo",
];

/** Sector names used by the Marinha in Avisos de Mau Tempo that include Bertioga. */
export const NAVY_SECTOR_KEYWORDS = [
  "charlie",
  "bravo",
  "arraial do cabo",
  "laguna",
  "cabo de santa marta",
  "cabo frio",
  "santos",
  "sao sebastiao",
  "são sebastião",
  "paranagua",
  "paranaguá",
  "metarea v",
];

/** IBGE code for Bertioga — used to filter INMET município lists. */
export const BERTIOGA_IBGE = "3506359";

/** Refresh policy (seconds) — also the server-side cache TTL. */
export const TTL = {
  weather: 600, // 10 min
  marine: 1800, // 30 min (model update cadence)
  grid: 900, // 15 min
  alerts: 300, // 5 min
  radar: 240, // 4 min (radar mosaic cadence)
  news: 1800, // 30 min
  events: 3600, // 60 min
  history: 21600, // 6 h
  models: 3600, // 60 min
  geocode: 604800, // 7 days
};

/** How old data may get before it is shown as aging / stale. */
export const FRESHNESS = {
  weather: { aging: 1800, stale: 5400 },
  marine: { aging: 7200, stale: 21600 },
  alerts: { aging: 1800, stale: 5400 },
  news: { aging: 7200, stale: 43200 },
  events: { aging: 43200, stale: 172800 },
  grid: { aging: 3600, stale: 10800 },
};

export const SOURCE_URLS = {
  openMeteoWeather: "https://api.open-meteo.com/v1/forecast",
  openMeteoMarine: "https://marine-api.open-meteo.com/v1/marine",
  openMeteoArchive: "https://archive-api.open-meteo.com/v1/archive",
  openMeteoClimate: "https://climate-api.open-meteo.com/v1/climate",
  openMeteoGeocoding: "https://geocoding-api.open-meteo.com/v1/search",
  inmetAvisosRss: "https://apiprevmet3.inmet.gov.br/avisos/rss",
  inmetAvisosAtivos: "https://apiprevmet3.inmet.gov.br/avisos/ativos",
  inmetSite: "https://alertas2.inmet.gov.br/",
  chmAvisos:
    "https://www.marinha.mil.br/chm/dados-do-smm-avisos-de-mau-tempo/avisos-de-mau-tempo",
  chmMeteoromarinha24:
    "https://www.marinha.mil.br/chm/dados-do-smm-meteoromarinha/previsao-24-horas",
  chmMeteoromarinha48:
    "https://www.marinha.mil.br/chm/dados-do-smm-meteoromarinha/previsao-48-horas",
  chmCartasSinoticas:
    "https://www.marinha.mil.br/chm/dados-do-smm-cartas-sinoticas/cartas-sinoticas",
  chmCiclones: "https://www.marinha.mil.br/chm/dados-do-smm-monitoramento-de-ciclones",
  cptecXml: "http://servicos.cptec.inpe.br/XML",
  defesaCivilSp: "https://www.defesacivil.sp.gov.br/",
  bertioga: "https://www.bertioga.sp.gov.br",
  rainviewer: "https://www.rainviewer.com/api.html",
};

/** News/event feeds. Each one fails independently. */
export type FeedDef = {
  id: string;
  name: string;
  kind: "rss" | "wp-json";
  url: string;
  priority: number; // 1 = highest (official)
  site: string;
};

export const NEWS_FEEDS: FeedDef[] = [
  {
    id: "bertioga-rss",
    name: "Prefeitura de Bertioga (RSS)",
    kind: "rss",
    url: "https://www.bertioga.sp.gov.br/feed/",
    priority: 1,
    site: "https://www.bertioga.sp.gov.br",
  },
  {
    id: "defesacivil-sp",
    name: "Defesa Civil SP",
    kind: "rss",
    url: "https://www.defesacivil.sp.gov.br/feed/",
    priority: 1,
    site: "https://www.defesacivil.sp.gov.br",
  },
  {
    id: "g1-santos",
    name: "G1 Santos e Região",
    kind: "rss",
    url: "https://g1.globo.com/rss/g1/sp/santos-regiao/",
    priority: 3,
    site: "https://g1.globo.com/sp/santos-regiao/",
  },
  {
    id: "agencia-marinha",
    name: "Agência Marinha de Notícias",
    kind: "rss",
    url: "https://www.marinha.mil.br/agenciadenoticias/rss.xml",
    priority: 2,
    site: "https://www.marinha.mil.br/agenciadenoticias",
  },
];

export const EVENT_FEEDS: FeedDef[] = [
  {
    // The wp-json endpoints answered 404 in production; the RSS feed is the
    // one channel the city hall actually publishes. Events are filtered out of
    // it by keyword rather than fetched from a dedicated calendar API, which
    // does not exist publicly.
    id: "bertioga-eventos-rss",
    name: "Prefeitura de Bertioga — Agenda",
    kind: "rss",
    url: "https://www.bertioga.sp.gov.br/feed/",
    priority: 1,
    site: "https://www.bertioga.sp.gov.br",
  },
];

/** Future expansion — the UI stays optimised for Riviera. */
export const FUTURE_LOCATIONS = [
  { id: "riviera", name: "Riviera de São Lourenço", active: true },
  { id: "guaruja", name: "Guarujá", active: false },
  { id: "maresias", name: "Maresias", active: false },
  { id: "ilhabela", name: "Ilhabela", active: false },
  { id: "ubatuba", name: "Ubatuba", active: false },
  { id: "santos", name: "Santos", active: false },
];
