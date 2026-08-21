"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { createPersistedStore, usePersisted } from "./browser-stores";
import type { Lang } from "./format";

type Dict = Record<string, { pt: string; en: string }>;

const DICT: Dict = {
  appName: { pt: "Riviera Coast Watch", en: "Riviera Coast Watch" },
  tagline: {
    pt: "Central de monitoramento costeiro — Riviera de São Lourenço, Bertioga",
    en: "Coastal monitoring centre — Riviera de São Lourenço, Bertioga",
  },
  now: { pt: "Agora", en: "Now" },
  overallStatus: { pt: "Situação da costa", en: "Coastal status" },
  officialWarnings: { pt: "Avisos oficiais", en: "Official warnings" },
  noWarnings: {
    pt: "Nenhum aviso oficial em vigor para Bertioga",
    en: "No official warning in force for Bertioga",
  },
  otherWarnings: {
    pt: "Avisos em outras áreas do litoral brasileiro",
    en: "Warnings for other stretches of the Brazilian coast",
  },
  weather: { pt: "Tempo", en: "Weather" },
  wind: { pt: "Vento", en: "Wind" },
  rain: { pt: "Chuva", en: "Rain" },
  ocean: { pt: "Mar", en: "Ocean" },
  temperature: { pt: "Temperatura", en: "Temperature" },
  feelsLike: { pt: "Sensação", en: "Feels like" },
  humidity: { pt: "Umidade", en: "Humidity" },
  dewPoint: { pt: "Ponto de orvalho", en: "Dew point" },
  pressure: { pt: "Pressão", en: "Pressure" },
  visibility: { pt: "Visibilidade", en: "Visibility" },
  uv: { pt: "UV", en: "UV" },
  cloudCover: { pt: "Nuvens", en: "Cloud cover" },
  gusts: { pt: "Rajadas", en: "Gusts" },
  direction: { pt: "Direção", en: "Direction" },
  waterTemp: { pt: "Água", en: "Water" },
  waveHeight: { pt: "Onda", en: "Wave" },
  wavePeriod: { pt: "Período", en: "Period" },
  swell: { pt: "Ondulação", en: "Swell" },
  current: { pt: "Corrente", en: "Current" },
  seaLevel: { pt: "Nível do mar (modelo)", en: "Sea level (model)" },
  map: { pt: "Mapa", en: "Map" },
  layers: { pt: "Camadas", en: "Layers" },
  forecast: { pt: "Previsão", en: "Forecast" },
  next24h: { pt: "Próximas 24 horas", en: "Next 24 hours" },
  next7d: { pt: "Próximos 7 dias", en: "Next 7 days" },
  extended: { pt: "Tendência estendida", en: "Extended outlook" },
  news: { pt: "Notícias da região", en: "Regional news" },
  events: { pt: "Eventos e atividades", en: "Events and activities" },
  sources: { pt: "Fontes de dados", en: "Data sources" },
  settings: { pt: "Configurações", en: "Settings" },
  commandCenter: { pt: "Centro de comando", en: "Command centre" },
  watchlist: { pt: "Meus alertas", en: "My watchlist" },
  updated: { pt: "Atualizado", en: "Updated" },
  source: { pt: "Fonte", en: "Source" },
  nextUpdate: { pt: "Próxima atualização", en: "Next update" },
  unavailable: { pt: "Dados temporariamente indisponíveis", en: "Data temporarily unavailable" },
  staleWarning: { pt: "Dado desatualizado", en: "Stale data" },
  method: { pt: "Como é calculado", en: "How it is calculated" },
  appCalculated: { pt: "Estimativa do aplicativo", en: "Application-derived estimate" },
  modelDerived: { pt: "Derivado de modelo", en: "Model-derived" },
  observed: { pt: "Observado", en: "Observed" },
  forecastClass: { pt: "Previsão", en: "Forecast" },
  officialAlert: { pt: "Aviso oficial", en: "Official alert" },
  sunMoon: { pt: "Sol e lua", en: "Sun and moon" },
  sunrise: { pt: "Nascer do sol", en: "Sunrise" },
  sunset: { pt: "Pôr do sol", en: "Sunset" },
  solarNoon: { pt: "Meio-dia solar", en: "Solar noon" },
  dayLength: { pt: "Duração do dia", en: "Day length" },
  moonPhase: { pt: "Fase da lua", en: "Moon phase" },
  illumination: { pt: "Iluminação", en: "Illumination" },
  modelComparison: { pt: "Comparação de modelos", en: "Model comparison" },
  agreement: { pt: "Convergência", en: "Agreement" },
  history: { pt: "Contexto histórico", en: "Historical context" },
  loading: { pt: "Carregando dados ao vivo…", en: "Loading live data…" },
  retry: { pt: "Tentar novamente", en: "Retry" },
  pause: { pt: "Pausar", en: "Pause" },
  play: { pt: "Animar", en: "Play" },
  disclaimer: {
    pt: "Dados de previsão têm caráter informativo. Modelos numéricos marinhos podem ter precisão reduzida junto à costa. Para navegação e decisões de emergência, consulte os avisos oficiais da Marinha do Brasil, da Defesa Civil e demais autoridades competentes.",
    en: "Forecast data is provided for information only. Marine numerical models may be less accurate near the shoreline. For navigation and emergency decisions, consult official notices from the Brazilian Navy, Defesa Civil and other competent authorities.",
  },
};

type I18nValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: keyof typeof DICT) => string;
  pick: (value: { pt: string; en: string } | null | undefined) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

const langStore = createPersistedStore<Lang>(
  "rcw:lang",
  "pt",
  (raw) => (raw === "en" ? "en" : "pt"),
  (value) => value,
);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangValue] = usePersisted(langStore, "pt");

  const setLang = useCallback(
    (next: Lang) => {
      setLangValue(next);
      document.documentElement.lang = next === "pt" ? "pt-BR" : "en";
    },
    [setLangValue],
  );

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      setLang,
      t: (key) => DICT[key]?.[lang] ?? String(key),
      pick: (item) => (item ? item[lang] : "—"),
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}
