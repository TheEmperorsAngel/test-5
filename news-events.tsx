"use client";

import { useMemo, useState } from "react";
import { Card, Eyebrow, Skeleton, Unavailable } from "@/components/ui";
import { formatDateTime, relativeAge } from "@/lib/format";
import { useNowMs } from "@/lib/browser-stores";
import { useI18n } from "@/lib/i18n";
import { useLiveData } from "@/lib/use-live-data";
import type { EventItem, NewsCategory, NewsItem } from "@/lib/types";

const CATEGORY_LABEL: Record<NewsCategory, { pt: string; en: string }> = {
  weather: { pt: "Tempo", en: "Weather" },
  ocean: { pt: "Mar", en: "Ocean" },
  traffic: { pt: "Trânsito", en: "Traffic" },
  emergency: { pt: "Emergência", en: "Emergency" },
  environment: { pt: "Meio ambiente", en: "Environment" },
  beaches: { pt: "Praias", en: "Beaches" },
  events: { pt: "Eventos", en: "Events" },
  infrastructure: { pt: "Infraestrutura", en: "Infrastructure" },
  "public-safety": { pt: "Segurança", en: "Public safety" },
  tourism: { pt: "Turismo", en: "Tourism" },
  general: { pt: "Geral", en: "General" },
};

const GEO_LABEL: Record<NewsItem["geoRelevance"], { pt: string; en: string }> = {
  riviera: { pt: "Riviera", en: "Riviera" },
  bertioga: { pt: "Bertioga", en: "Bertioga" },
  "baixada-santista": { pt: "Baixada Santista", en: "Baixada Santista" },
  "litoral-sp": { pt: "Litoral SP", en: "SP coast" },
  regional: { pt: "Regional", en: "Regional" },
};

type NewsPayload = {
  items: NewsItem[];
  feedsOk: string[];
  feedsFailed: { id: string; name: string; error: string }[];
  retrievedAt?: string;
  error?: string;
};

export function NewsFeed() {
  const { lang, t } = useI18n();
  const { data, loading, error } = useLiveData<NewsPayload>("/api/news", 30 * 60 * 1000);
  const [category, setCategory] = useState<NewsCategory | "all">("all");

  const items = useMemo(() => {
    const list = data?.items ?? [];
    return category === "all" ? list : list.filter((item) => item.category === category);
  }, [data, category]);

  const categories = useMemo(() => {
    const present = new Set((data?.items ?? []).map((item) => item.category));
    return [...present];
  }, [data]);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>{t("news")}</Eyebrow>
        {data?.retrievedAt ? (
          <span className="text-[11px] text-muted">{relativeAge(data.retrievedAt, lang)}</span>
        ) : null}
      </div>

      {categories.length > 1 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("all")}
            aria-pressed={category === "all"}
            className={`focus-ring rounded-full border px-2.5 py-1 text-[11px] ${
              category === "all" ? "border-accent bg-accent-soft text-ink" : "border-line text-muted"
            }`}
          >
            {lang === "pt" ? "Tudo" : "All"}
          </button>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={`focus-ring rounded-full border px-2.5 py-1 text-[11px] ${
                category === item ? "border-accent bg-accent-soft text-ink" : "border-line text-muted"
              }`}
            >
              {CATEGORY_LABEL[item][lang]}
            </button>
          ))}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="mt-4 space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : null}

      {error && !data ? (
        <div className="mt-3">
          <Unavailable message={t("unavailable")} detail={error} />
        </div>
      ) : null}

      {data && items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          {lang === "pt"
            ? "Nenhuma notícia recente com relevância local nos canais monitorados."
            : "No recent locally relevant news in the monitored channels."}
        </p>
      ) : null}

      <ul className="mt-3 divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="py-3">
            <a
              href={item.link}
              target="_blank"
              rel="noreferrer noopener"
              className="focus-ring block hover:text-accent"
            >
              <p className="text-sm font-medium text-ink">{item.title}</p>
            </a>
            <p className="mt-1 line-clamp-2 text-xs text-muted">{item.summary}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
              <span className="rounded border border-line px-1.5 py-0.5">
                {CATEGORY_LABEL[item.category][lang]}
              </span>
              <span className="rounded border border-line px-1.5 py-0.5">
                {GEO_LABEL[item.geoRelevance][lang]}
              </span>
              <span>{item.publisher}</span>
              <span>·</span>
              <span>{formatDateTime(item.publishedAt, lang)}</span>
            </p>
          </li>
        ))}
      </ul>

      {data && data.feedsFailed.length > 0 ? (
        <p className="mt-3 border-t border-line pt-2 text-[11px] text-muted">
          {lang === "pt" ? "Canais indisponíveis: " : "Unavailable channels: "}
          {data.feedsFailed.map((feed) => feed.name).join(", ")}
        </p>
      ) : null}
    </Card>
  );
}

type EventsPayload = {
  items: EventItem[];
  feedsFailed: { id: string; name: string; error: string }[];
  retrievedAt?: string;
};

const WINDOWS = [
  { id: "today", pt: "Hoje", en: "Today", days: 1 },
  { id: "weekend", pt: "Fim de semana", en: "This weekend", days: 7 },
  { id: "7d", pt: "7 dias", en: "7 days", days: 7 },
  { id: "30d", pt: "30 dias", en: "30 days", days: 30 },
] as const;

export function EventsList() {
  const { lang, t } = useI18n();
  const { data, loading, error } = useLiveData<EventsPayload>("/api/events", 60 * 60 * 1000);
  const [window, setWindow] = useState<(typeof WINDOWS)[number]["id"]>("7d");
  const nowMs = useNowMs();

  const items = useMemo(() => {
    const config = WINDOWS.find((item) => item.id === window)!;
    const now = nowMs;
    return (data?.items ?? []).filter((item) => {
      if (!item.startsAt) return false;
      const time = new Date(item.startsAt).getTime();
      if (time < now - 12 * 3600000) return false;
      if (window === "weekend") {
        const day = new Date(item.startsAt).getDay();
        return (day === 0 || day === 6) && time <= now + 7 * 86400000;
      }
      return time <= now + config.days * 86400000;
    });
  }, [data, window, nowMs]);

  return (
    <Card>
      <Eyebrow>{t("events")}</Eyebrow>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {WINDOWS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setWindow(item.id)}
            aria-pressed={window === item.id}
            className={`focus-ring rounded-full border px-2.5 py-1 text-[11px] ${
              window === item.id ? "border-accent bg-accent-soft text-ink" : "border-line text-muted"
            }`}
          >
            {lang === "pt" ? item.pt : item.en}
          </button>
        ))}
      </div>

      {loading && !data ? <Skeleton className="mt-3 h-20" /> : null}
      {error && !data ? (
        <div className="mt-3">
          <Unavailable message={t("unavailable")} detail={error} />
        </div>
      ) : null}

      {data && items.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          {lang === "pt"
            ? "Nenhum evento com data explícita publicado nos canais oficiais para este período."
            : "No dated events published on the official channels for this window."}
        </p>
      ) : null}

      <ul className="mt-3 divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="py-3">
            <a
              href={item.link}
              target="_blank"
              rel="noreferrer noopener"
              className="focus-ring text-sm font-medium text-ink hover:text-accent"
            >
              {item.title}
            </a>
            <p className="mt-1 flex flex-wrap gap-x-2 text-[11px] text-muted">
              <span className="readout">{formatDateTime(item.startsAt, lang)}</span>
              {item.startTimeLabel ? <span>· {item.startTimeLabel}</span> : null}
              {item.location ? <span>· {item.location}</span> : null}
              <span>· {item.source}</span>
            </p>
          </li>
        ))}
      </ul>

      <p className="mt-3 border-t border-line pt-2 text-[11px] text-muted">
        {lang === "pt"
          ? "Datas extraídas automaticamente das publicações oficiais da Prefeitura. Confirme no link antes de se programar."
          : "Dates are extracted automatically from the municipality's own publications. Confirm on the source link."}
      </p>
    </Card>
  );
}
