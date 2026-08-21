"use client";

import { ApiStatusPanel } from "@/components/panels";
import { Card, DataClassTag, Eyebrow } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import type { DataClass } from "@/lib/types";

type Entry = {
  id: string;
  name: string;
  url: string;
  dataClass: DataClass;
  tier: string;
  pt: { what: string; used: string; caveat?: string; cadence: string };
  en: { what: string; used: string; caveat?: string; cadence: string };
};

const ENTRIES: Entry[] = [
  {
    id: "open-meteo",
    name: "Open-Meteo — Forecast API",
    url: "https://open-meteo.com/en/docs",
    dataClass: "forecast",
    tier: "5–6",
    pt: {
      what: "Previsão numérica horária e diária para o ponto da Riviera, com mistura automática de modelos (best_match) e variáveis em níveis de pressão.",
      used: "Temperatura, sensação, umidade, ponto de orvalho, pressão, precipitação e probabilidade, nuvens, visibilidade, vento e rajadas, UV, radiação solar, CAPE, e os campos em grade que alimentam o mapa e as partículas de vento.",
      caveat:
        "As condições “atuais” do Open-Meteo são a saída do modelo para a hora corrente, e não a leitura de uma estação meteorológica em Bertioga.",
      cadence: "Atualização típica a cada 1 h; cache do app: 10 min.",
    },
    en: {
      what: "Hourly and daily numerical forecast for the Riviera point, with automatic model blending (best_match) and pressure-level variables.",
      used: "Temperature, apparent temperature, humidity, dew point, pressure, precipitation and probability, cloud, visibility, wind and gusts, UV, solar radiation, CAPE, plus the gridded fields behind the map and wind particles.",
      caveat:
        "Open-Meteo “current” values are the model output for the current hour, not a reading from a weather station in Bertioga.",
      cadence: "Typically hourly; app cache: 10 min.",
    },
  },
  {
    id: "open-meteo-marine",
    name: "Open-Meteo — Marine API",
    url: "https://open-meteo.com/en/docs/marine-weather-api",
    dataClass: "model-derived",
    tier: "6",
    pt: {
      what: "Modelo global de ondas e oceano no ponto marítimo em frente à Riviera.",
      used: "Altura, direção e período de onda, vaga de vento, ondulação primária e secundária, temperatura da superfície do mar, velocidade e direção de corrente, altura de nível do mar modelada.",
      caveat:
        "Modelos oceânicos globais têm resolução grosseira junto à costa. Corrente, nível do mar e maré exibidos aqui são derivados de modelo e não têm qualidade náutica — para navegação use a Tábua de Marés e os avisos da Marinha.",
      cadence: "Ciclo do modelo, tipicamente 6–12 h; cache do app: 30 min.",
    },
    en: {
      what: "Global wave and ocean model at the marine point offshore of Riviera.",
      used: "Wave height, direction and period, wind wave, primary and secondary swell, sea-surface temperature, current speed and direction, modelled sea-level height.",
      caveat:
        "Global ocean models are coarse near the shoreline. Current, sea level and tide shown here are model-derived and are not navigation-grade — use the Navy tide tables and warnings for navigation.",
      cadence: "Model cycle, typically 6–12 h; app cache: 30 min.",
    },
  },
  {
    id: "inmet",
    name: "INMET — Avisos meteorológicos",
    url: "https://alertas2.inmet.gov.br/",
    dataClass: "official-alert",
    tier: "3",
    pt: {
      what: "Avisos oficiais ativos do Instituto Nacional de Meteorologia, com polígono e lista de municípios.",
      used: "Chuva intensa, tempestade, ventos costeiros, granizo, calor, baixa umidade. O app verifica se Bertioga está na lista de municípios ou dentro do polígono antes de destacar o aviso.",
      cadence: "Consulta a cada 5 min.",
    },
    en: {
      what: "Active official warnings from the national meteorological institute, with polygon and municipality list.",
      used: "Heavy rain, thunderstorms, coastal winds, hail, heat, low humidity. The app checks whether Bertioga is in the municipality list or inside the polygon before highlighting a warning.",
      cadence: "Polled every 5 min.",
    },
  },
  {
    id: "marinha",
    name: "Marinha do Brasil — CHM / Serviço Meteorológico Marinho",
    url: "https://www.marinha.mil.br/chm/",
    dataClass: "official-alert",
    tier: "2",
    pt: {
      what: "Avisos de Mau Tempo (vento forte, muito forte, mar grosso, ressaca) e boletins Meteoromarinha para as áreas da METAREA V.",
      used: "Avisos e boletins são lidos das páginas do CHM e filtrados pelos setores que contêm Bertioga — a faixa costeira entre Laguna e Arraial do Cabo (setores Charlie/Bravo).",
      caveat:
        "A leitura é feita por um adaptador de HTML: se o CHM mudar o layout, o cartão mostra indisponibilidade e o link para a página oficial, nunca um texto inventado.",
      cadence: "Consulta a cada 5 min.",
    },
    en: {
      what: "Rough-weather warnings (strong wind, very strong wind, rough sea, ressaca) and Meteoromarinha bulletins for METAREA V areas.",
      used: "Warnings and bulletins are read from the CHM pages and filtered to the sectors containing Bertioga — the coastal stretch between Laguna and Arraial do Cabo (Charlie/Bravo).",
      caveat:
        "Reading is done by an HTML adapter: if CHM changes its layout the card shows unavailable plus the official link, never invented text.",
      cadence: "Polled every 5 min.",
    },
  },
  {
    id: "defesa-civil",
    name: "Defesa Civil SP e Prefeitura de Bertioga",
    url: "https://www.defesacivil.sp.gov.br/",
    dataClass: "official-alert",
    tier: "1 / 4",
    pt: {
      what: "Comunicados de defesa civil estadual e municipal publicados nos canais oficiais.",
      used: "Título, risco, local, horário de emissão, validade, descrição, ação recomendada e link. Comunicados de emergência têm a maior prioridade da hierarquia de alertas.",
      cadence: "Consulta a cada 5 min.",
    },
    en: {
      what: "State and municipal civil defence notices published on official channels.",
      used: "Title, risk, location, issue time, validity, description, recommended action and link. Emergency notices sit at the top of the alert hierarchy.",
      cadence: "Polled every 5 min.",
    },
  },
  {
    id: "cptec",
    name: "CPTEC / INPE",
    url: "http://servicos.cptec.inpe.br/XML/",
    dataClass: "forecast",
    tier: "6",
    pt: {
      what: "Previsão brasileira de referência para Bertioga, usada como segunda opinião ao lado do Open-Meteo.",
      used: "Previsão de 7 dias e condição do tempo por dia, exibida como comparação. Uma falha do CPTEC nunca derruba o restante do painel.",
      cadence: "Consulta a cada 10 min.",
    },
    en: {
      what: "Brazilian reference forecast for Bertioga, used as a second opinion alongside Open-Meteo.",
      used: "Seven-day forecast and daily condition, shown as a comparison. A CPTEC failure never takes down the rest of the dashboard.",
      cadence: "Polled every 10 min.",
    },
  },
  {
    id: "rainviewer",
    name: "RainViewer — mosaico de radar",
    url: "https://www.rainviewer.com/api.html",
    dataClass: "observed",
    tier: "5",
    pt: {
      what: "Mosaico global de radar meteorológico, com quadros passados observados e um curto nowcast.",
      used: "Camada animada de precipitação no mapa. Cada quadro é rotulado como observado ou nowcast.",
      caveat:
        "A cobertura de radar sobre o litoral paulista vem de terceiros e pode ser parcial ou intermitente: ausência de eco não significa ausência de chuva.",
      cadence: "Novos quadros a cada ~10 min; cache do app: 4 min.",
    },
    en: {
      what: "Global weather-radar mosaic with observed past frames and a short nowcast.",
      used: "Animated precipitation layer on the map. Each frame is labelled observed or nowcast.",
      caveat:
        "Radar coverage over the São Paulo coast is third-party and may be partial or intermittent: no echo does not mean no rain.",
      cadence: "New frames roughly every 10 min; app cache: 4 min.",
    },
  },
  {
    id: "archive",
    name: "Open-Meteo — Historical / Archive API",
    url: "https://open-meteo.com/en/docs/historical-weather-api",
    dataClass: "observed",
    tier: "—",
    pt: {
      what: "Reanálise horária para comparar hoje com ontem, com a semana passada e com a média climatológica do mês.",
      used: "Contexto histórico e anomalia de temperatura.",
      caveat: "Reanálise não é a mesma coisa que a leitura de uma estação: o app rotula a série como climatologia calculada.",
      cadence: "Cache de 6 h.",
    },
    en: {
      what: "Hourly reanalysis used to compare today with yesterday, last week and the monthly climatological average.",
      used: "Historical context and temperature anomaly.",
      caveat: "Reanalysis is not a station reading: the app labels the series as computed climatology.",
      cadence: "Cached for 6 h.",
    },
  },
  {
    id: "basemap",
    name: "OpenStreetMap, CARTO e Esri World Imagery",
    url: "https://www.openstreetmap.org/copyright",
    dataClass: "observed",
    tier: "—",
    pt: {
      what: "Camadas de base do mapa: carta CARTO Voyager, mapa OSM padrão e imagem de satélite Esri.",
      used: "Fundo cartográfico. A atribuição aparece no canto do mapa, conforme exigido por cada provedor.",
      cadence: "Estático.",
    },
    en: {
      what: "Map base layers: CARTO Voyager chart, standard OSM map and Esri satellite imagery.",
      used: "Cartographic background. Attribution is shown in the map corner as required by each provider.",
      cadence: "Static.",
    },
  },
];

const HIERARCHY_PT = [
  "Aviso oficial de emergência (Defesa Civil)",
  "Aviso marítimo da Marinha do Brasil",
  "Aviso meteorológico do INMET",
  "Comunicado da Defesa Civil / Prefeitura",
  "Risco de previsão com alta concordância entre modelos",
  "Risco de um único modelo",
  "Indicadores calculados pelo aplicativo",
];

const HIERARCHY_EN = [
  "Official emergency warning (Defesa Civil)",
  "Brazilian Navy maritime warning",
  "INMET meteorological warning",
  "Defesa Civil / city hall notice",
  "High-confidence multi-model forecast risk",
  "Single-model risk",
  "Application-derived indicators",
];

export function SourcesCatalogue() {
  const { lang } = useI18n();
  const hierarchy = lang === "pt" ? HIERARCHY_PT : HIERARCHY_EN;

  return (
    <div className="mx-auto max-w-[1000px] space-y-6 px-3 py-6 sm:px-5">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {lang === "pt" ? "Fontes de dados" : "Data sources"}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
          {lang === "pt"
            ? "Todo número exibido no painel vem de uma destas fontes e carrega uma etiqueta de classe: observado, previsão, aviso oficial, derivado de modelo ou calculado por este aplicativo. Nada é preenchido com valor sintético quando uma fonte falha — o cartão mostra o último valor bom com marcação de desatualizado, ou avisa que os dados estão indisponíveis."
            : "Every number on the dashboard comes from one of these sources and carries a class tag: observed, forecast, official alert, model-derived or application-derived. Nothing is filled in with synthetic values when a source fails — the card shows the last good value flagged as stale, or reports that data is unavailable."}
        </p>
      </header>

      <Card>
        <Eyebrow>{lang === "pt" ? "Hierarquia de alertas" : "Alert hierarchy"}</Eyebrow>
        <ol className="mt-3 space-y-1.5 text-sm">
          {hierarchy.map((item, index) => (
            <li key={item} className="flex gap-3">
              <span className="readout w-5 shrink-0 text-[var(--muted)]">{index + 1}</span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
          {lang === "pt"
            ? "Uma nota calculada favorável nunca sobrepõe um aviso oficial: se a Marinha emite aviso de mar grosso, o status da costa é rebaixado mesmo com Beach Day Score alto."
            : "A favourable calculated score never overrides an official warning: if the Navy issues a rough-sea warning, the coastal status is downgraded even with a high Beach Day Score."}
        </p>
      </Card>

      <ApiStatusPanel />

      <div className="space-y-4">
        {ENTRIES.map((entry) => {
          const copy = lang === "pt" ? entry.pt : entry.en;
          return (
            <Card key={entry.id} as="article">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight">{entry.name}</h2>
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="focus-ring text-xs text-[var(--accent)] underline underline-offset-2"
                  >
                    {entry.url}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <DataClassTag dataClass={entry.dataClass} />
                  <span className="rounded-full border border-[var(--line)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">
                    {lang === "pt" ? "Prioridade" : "Tier"} {entry.tier}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed">{copy.what}</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{copy.used}</p>
              {copy.caveat ? (
                <p className="mt-3 rounded-lg bg-[var(--surface-2)] p-3 text-xs leading-relaxed">
                  <strong className="font-semibold">
                    {lang === "pt" ? "Limitação: " : "Caveat: "}
                  </strong>
                  {copy.caveat}
                </p>
              ) : null}
              <p className="mt-2 text-[11px] text-[var(--muted)]">{copy.cadence}</p>
            </Card>
          );
        })}
      </div>

      <Card>
        <Eyebrow>{lang === "pt" ? "Indicadores calculados aqui" : "Indicators calculated here"}</Eyebrow>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
          {lang === "pt"
            ? "Chance de Dia Aberto, Beach Day Score, Condições do Mar, Risco de Tempestade, Risco de Vento, Risco de Onda, Estimativa de Chegada de Chuva, Confiança da Previsão e Status Geral da Costa são calculados por este aplicativo a partir das fontes acima. Cada cartão traz um botão que abre os fatores e o peso usados. Nenhum deles é uma classificação oficial de segurança."
            : "Clear Day Probability, Beach Day Score, Marine Conditions, Storm Risk, Wind Risk, Wave Risk, Rain Arrival Estimate, Forecast Confidence and Overall Coastal Status are computed by this application from the sources above. Each card exposes the factors and weights behind it. None of them is an official safety rating."}
        </p>
      </Card>
    </div>
  );
}
