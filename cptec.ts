import { SOURCE_URLS } from "../config";
import { xmlParser } from "../feeds";
import { fetchText } from "../fetcher";
import { normalize, toPlainText } from "../sanitize";

export type CptecDay = {
  date: string;
  condition: string;
  conditionCode: string;
  tempMax: number | null;
  tempMin: number | null;
  uvMax: number | null;
};

export type CptecWaveDay = {
  date: string;
  agitation: string;
  waveHeight: number | null;
  waveDirection: string;
  windSpeed: number | null;
  windDirection: string;
};

export type CptecBundle = {
  cityId: number;
  cityName: string;
  updatedAt: string | null;
  days: CptecDay[];
  waves: CptecWaveDay[];
  link: string;
};

const CONDITION_LABELS: Record<string, string> = {
  ec: "Encoberto com chuvas isoladas",
  ci: "Chuvas isoladas",
  c: "Chuva",
  in: "Instável",
  pp: "Possibilidade de pancadas de chuva",
  cm: "Chuva pela manhã",
  cn: "Chuva à noite",
  pt: "Pancadas de chuva à tarde",
  pm: "Pancadas de chuva pela manhã",
  np: "Nublado e pancadas de chuva",
  pc: "Pancadas de chuva",
  pn: "Parcialmente nublado",
  cv: "Chuvisco",
  ch: "Chuvoso",
  t: "Tempestade",
  ps: "Predomínio de sol",
  e: "Encoberto",
  n: "Nublado",
  cl: "Céu claro",
  nv: "Nevoeiro",
  g: "Geada",
  ne: "Neve",
  nd: "Não definido",
  pnt: "Pancadas de chuva à noite",
  psc: "Possibilidade de chuva",
  pcm: "Possibilidade de chuva pela manhã",
  pct: "Possibilidade de chuva à tarde",
  pcn: "Possibilidade de chuva à noite",
  npt: "Nublado com pancadas à tarde",
  npn: "Nublado com pancadas à noite",
  ncn: "Nublado com possibilidade de chuva à noite",
  nct: "Nublado com possibilidade de chuva à tarde",
  ncm: "Nublado com possibilidade de chuva pela manhã",
  npm: "Nublado com pancadas pela manhã",
  npp: "Nublado com pancadas de chuva",
  vn: "Variação de nebulosidade",
  ct: "Chuva à tarde",
  ppn: "Possibilidade de pancadas à noite",
  ppt: "Possibilidade de pancadas à tarde",
  ppm: "Possibilidade de pancadas pela manhã",
};

function num(value: unknown): number | null {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

async function resolveCityId(): Promise<{ id: number; name: string }> {
  const xml = await fetchText(`${SOURCE_URLS.cptecXml}/listaCidades?city=Bertioga`, {
    sourceId: "cptec-cidades",
    sourceLabel: "CPTEC/INPE — Localidades",
    sourceUrl: `${SOURCE_URLS.cptecXml}/`,
    accept: "text/xml, application/xml",
    timeoutMs: 12000,
  });
  const parsed = xmlParser.parse(xml) as {
    cidades?: { cidade?: unknown };
  };
  const cities = asArray(parsed.cidades?.cidade as Record<string, unknown>[] | undefined);
  const match =
    cities.find(
      (city) =>
        normalize(String(city.nome ?? "")) === "bertioga" && String(city.uf ?? "") === "SP",
    ) ?? cities[0];
  const id = num(match?.id);
  if (id == null) throw new Error("CPTEC: município não encontrado");
  return { id, name: String(match?.nome ?? "Bertioga") };
}

export async function fetchCptec(): Promise<CptecBundle> {
  const city = await resolveCityId();

  const forecastXml = await fetchText(
    `${SOURCE_URLS.cptecXml}/cidade/7dias/${city.id}/previsao.xml`,
    {
      sourceId: "cptec-previsao",
      sourceLabel: "CPTEC/INPE — Previsão municipal",
      sourceUrl: `${SOURCE_URLS.cptecXml}/`,
      accept: "text/xml, application/xml",
      timeoutMs: 12000,
    },
  );
  const forecast = xmlParser.parse(forecastXml) as {
    cidade?: { atualizacao?: string; previsao?: unknown };
  };
  const days = asArray(forecast.cidade?.previsao as Record<string, unknown>[] | undefined).map(
    (day) => {
      const code = normalize(String(day.tempo ?? ""));
      return {
        date: String(day.dia ?? ""),
        conditionCode: code,
        condition: CONDITION_LABELS[code] ?? toPlainText(String(day.tempo ?? ""), 60),
        tempMax: num(day.maxima),
        tempMin: num(day.minima),
        uvMax: num(day.iuv),
      };
    },
  );

  let waves: CptecWaveDay[] = [];
  try {
    const wavesXml = await fetchText(
      `${SOURCE_URLS.cptecXml}/cidade/${city.id}/todos/tempos/ondas.xml`,
      {
        sourceId: "cptec-ondas",
        sourceLabel: "CPTEC/INPE — Previsão de ondas",
        sourceUrl: `${SOURCE_URLS.cptecXml}/`,
        accept: "text/xml, application/xml",
        timeoutMs: 12000,
      },
    );
    const parsed = xmlParser.parse(wavesXml) as { cidade?: { previsao?: unknown } };
    waves = asArray(parsed.cidade?.previsao as Record<string, unknown>[] | undefined).flatMap(
      (day) => {
        const periods = ["manha", "tarde", "noite"] as const;
        return periods
          .map((period) => day[period] as Record<string, unknown> | undefined)
          .filter((entry): entry is Record<string, unknown> => Boolean(entry))
          .map((entry) => ({
            date: String(day.dia ?? ""),
            agitation: toPlainText(String(entry.agitacao ?? ""), 40),
            waveHeight: num(entry.altura),
            waveDirection: toPlainText(String(entry.direcao ?? ""), 20),
            windSpeed: num(entry.vento),
            windDirection: toPlainText(String(entry.vento_dir ?? ""), 20),
          }));
      },
    );
  } catch {
    waves = [];
  }

  return {
    cityId: city.id,
    cityName: city.name,
    updatedAt: forecast.cidade?.atualizacao ?? null,
    days,
    waves,
    link: "https://www.cptec.inpe.br/",
  };
}
