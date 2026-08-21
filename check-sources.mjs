#!/usr/bin/env node
/**
 * Verificação de fontes — roda contra as APIs reais, fora do Next.
 *
 *   node scripts/check-sources.mjs
 *
 * Serve para responder rapidamente "o painel está sem dados por culpa de quem?".
 * Não usa nenhuma chave: todas as fontes primárias do projeto são abertas.
 */

const LAT = process.env.RCW_LATITUDE ?? "-23.8083";
const LON = process.env.RCW_LONGITUDE ?? "-45.9958";

const CHECKS = [
  {
    id: "open-meteo-weather",
    label: "Open-Meteo — Forecast",
    url: `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,wind_speed_10m&timezone=America%2FSao_Paulo`,
    expect: (json) => typeof json?.current?.temperature_2m === "number",
    hint: (json) => `t=${json?.current?.temperature_2m}°C vento=${json?.current?.wind_speed_10m}km/h`,
  },
  {
    id: "open-meteo-marine",
    label: "Open-Meteo — Marine",
    url: `https://marine-api.open-meteo.com/v1/marine?latitude=${LAT}&longitude=${LON}&current=wave_height,sea_surface_temperature&timezone=America%2FSao_Paulo`,
    expect: (json) => json?.current != null,
    hint: (json) =>
      `onda=${json?.current?.wave_height}m água=${json?.current?.sea_surface_temperature}°C`,
  },
  {
    id: "open-meteo-geocoding",
    label: "Open-Meteo — Geocoding",
    url: "https://geocoding-api.open-meteo.com/v1/search?name=Bertioga&count=1&language=pt&format=json",
    expect: (json) => Array.isArray(json?.results),
    hint: (json) => `${json?.results?.[0]?.name} ${json?.results?.[0]?.latitude}`,
  },
  {
    id: "open-meteo-archive",
    label: "Open-Meteo — Archive",
    url: `https://archive-api.open-meteo.com/v1/archive?latitude=${LAT}&longitude=${LON}&start_date=2024-08-01&end_date=2024-08-03&daily=temperature_2m_mean&timezone=America%2FSao_Paulo`,
    expect: (json) => Array.isArray(json?.daily?.time),
    hint: (json) => `${json?.daily?.time?.length} dias`,
  },
  {
    id: "inmet-avisos",
    label: "INMET — avisos ativos",
    url: "https://apiprevmet3.inmet.gov.br/avisos/ativos",
    expect: (json) => json != null,
    hint: (json) => `${(json?.hoje?.length ?? 0) + (json?.futuro?.length ?? 0)} avisos`,
  },
  {
    id: "rainviewer",
    label: "RainViewer — catálogo de radar",
    url: "https://api.rainviewer.com/public/weather-maps.json",
    expect: (json) => Array.isArray(json?.radar?.past),
    hint: (json) => `${json?.radar?.past?.length} quadros passados`,
  },
  {
    id: "marinha-chm",
    label: "Marinha/CHM — Avisos de Mau Tempo",
    url: "https://www.marinha.mil.br/chm/dados-do-smm-avisos-de-mau-tempo/avisos-de-mau-tempo",
    text: true,
    expect: (body) => body.length > 500,
    hint: (body) => `${Math.round(body.length / 1024)} kB de HTML`,
  },
  {
    id: "cptec",
    label: "CPTEC/INPE — lista de cidades",
    url: "http://servicos.cptec.inpe.br/XML/listaCidades?city=Bertioga",
    text: true,
    expect: (body) => body.includes("<cidade>") || body.includes("<nome>"),
    hint: () => "XML recebido",
  },
  {
    id: "bertioga",
    label: "Prefeitura de Bertioga — WP JSON",
    url: "https://www.bertioga.sp.gov.br/wp-json/wp/v2/posts?per_page=1",
    expect: (json) => Array.isArray(json),
    hint: (json) => `${json?.length} post(s)`,
  },
];

const GREEN = "\u001b[32m";
const RED = "\u001b[31m";
const DIM = "\u001b[2m";
const RESET = "\u001b[0m";

async function run(check) {
  const started = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(check.url, {
      signal: controller.signal,
      headers: { "User-Agent": "RivieraCoastWatch/1.0 (source check)" },
    });
    clearTimeout(timer);
    const ms = Date.now() - started;
    if (!response.ok) {
      return { ok: false, ms, detail: `HTTP ${response.status}` };
    }
    const payload = check.text ? await response.text() : await response.json();
    const ok = check.expect(payload);
    return {
      ok,
      ms,
      detail: ok ? check.hint(payload) : "resposta com formato inesperado",
    };
  } catch (error) {
    return { ok: false, ms: Date.now() - started, detail: error.message };
  }
}

const results = await Promise.all(CHECKS.map(run));

console.log(`\nRiviera Coast Watch — verificação de fontes (${new Date().toISOString()})\n`);
let failures = 0;
CHECKS.forEach((check, index) => {
  const result = results[index];
  if (!result.ok) failures += 1;
  const mark = result.ok ? `${GREEN}OK  ${RESET}` : `${RED}FALHA${RESET}`;
  console.log(
    `${mark} ${check.label.padEnd(38)} ${String(result.ms).padStart(5)} ms  ${DIM}${result.detail}${RESET}`,
  );
});

console.log(
  `\n${CHECKS.length - failures}/${CHECKS.length} fontes responderam. ` +
    "Falhas isoladas não derrubam o painel: cada adaptador é independente.\n",
);
process.exit(0);
