"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { AlertStack, Disclaimer } from "@/components/alerts";
import { CompassRose } from "@/components/compass-rose";
import { OceanCard, RainCard, WeatherCard, WindCard } from "@/components/conditions";
import { CptecCard, HistoryCard, ModelComparison, NavyBulletinCard } from "@/components/extras";
import { BeachPanel, DailyStrip, HourlyChart } from "@/components/forecast";
import { IndicatorCard, RainArrivalStrip, StormCard } from "@/components/indicators";
import { EventsList, NewsFeed } from "@/components/news-events";
import { WatchlistPanel, type WatchInputs } from "@/components/panels";
import { StatusHeader } from "@/components/status-header";
import { SunMoonCard } from "@/components/sun-moon";
import { Timeline } from "@/components/timeline";
import { Card, Eyebrow, Skeleton, Unavailable } from "@/components/ui";
import { useNowMs } from "@/lib/browser-stores";
import { useI18n } from "@/lib/i18n";
import { useLiveData } from "@/lib/use-live-data";
import type { Overview } from "@/lib/services/overview";

const CoastMap = dynamic(() => import("@/components/map/coast-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-[420px] rounded-2xl" />,
});

/** Overview refresh: the server cache decides what is actually re-fetched. */
const REFRESH_MS = 5 * 60 * 1000;
const TIMELINE_MAX = 72;

function SectionTitle({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="mb-3 text-[15px] font-semibold tracking-tight">
      {children}
    </h2>
  );
}

function watchInputsFrom(overview: Overview | null, now: number): WatchInputs {
  if (!overview || !now) {
    return {
      rainProbability24h: null,
      rain24h: null,
      gustMax24h: null,
      waveMax24h: null,
      uvMax: null,
      officialAlerts: 0,
    };
  }
  const horizon = now + 24 * 3600 * 1000;
  const hours = (overview.weather.data?.hourly ?? []).filter(
    (hour) => new Date(hour.time).getTime() <= horizon,
  );
  const marine = (overview.marine.data?.hourly ?? []).filter(
    (hour) => new Date(hour.time).getTime() <= horizon,
  );
  const bucket24 = overview.rain.find((item) => item.hours === 24) ?? null;
  const gusts = hours.map((hour) => hour.windGust).filter((v): v is number => v != null);
  const waves = marine.map((hour) => hour.waveHeight).filter((v): v is number => v != null);

  return {
    rainProbability24h: bucket24?.maxProbability ?? null,
    rain24h: bucket24?.totalMm ?? null,
    gustMax24h: gusts.length ? Math.max(...gusts) : null,
    waveMax24h: waves.length ? Math.max(...waves) : null,
    uvMax: overview.weather.data?.daily?.[0]?.uvIndexMax ?? null,
    officialAlerts: overview.alerts.local.length,
  };
}

export function Dashboard({ variant = "standard" }: { variant?: "standard" | "command" }) {
  const { lang, t } = useI18n();
  const { data, loading, error, refresh } = useLiveData<Overview>("/api/overview", REFRESH_MS);
  const [timeIndex, setTimeIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const now = useNowMs();

  const watchInputs = useMemo(() => watchInputsFrom(data, now), [data, now]);

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-[1200px] space-y-4 px-3 py-6 sm:px-5">
        <p className="text-sm text-[var(--muted)]">{t("loading")}</p>
        <Skeleton className="h-32 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-[900px] px-3 py-10 sm:px-5">
        <Card>
          <Unavailable message={t("unavailable")} detail={error} />
          <button
            type="button"
            onClick={refresh}
            className="focus-ring mt-4 rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm hover:border-[var(--accent)]"
          >
            {t("retry")}
          </button>
        </Card>
      </div>
    );
  }

  const hourly = data.weather.data?.hourly ?? [];
  const marineHourly = data.marine.data?.hourly ?? [];
  const reference = now || new Date(data.generatedAt).getTime();
  const nextHour = hourly.find((hour) => new Date(hour.time).getTime() > reference) ?? null;
  const severeNow =
    data.status.level === "severe" ||
    data.status.level === "elevated" ||
    data.alerts.local.some((alert) => alert.severity === "severe" || alert.severity === "extreme");

  const statusBlock = (
    <StatusHeader
      status={data.status}
      weather={data.weather.data?.current ?? null}
      marine={data.marine.data?.current ?? null}
      generatedAt={data.generatedAt}
      locationLabel={data.location.label}
      resolved={data.location.resolved}
      sector={lang === "pt" ? data.location.sector.descriptionPt : data.location.sector.descriptionEn}
    />
  );

  const alertsBlock = <AlertStack local={data.alerts.local} other={data.alerts.other} />;

  const weatherBlock = <WeatherCard weather={data.weather.data?.current ?? null} envelope={data.weather} />;

  const rainBlock = (
    <div className="space-y-4">
      <RainCard
        buckets={data.rain}
        current={data.weather.data?.current ?? null}
        nextHour={nextHour}
        envelope={data.weather}
      />
      <RainArrivalStrip arrival={data.indicators.rainArrival} />
    </div>
  );

  const windBlock = (
    <div className="space-y-4">
      <WindCard weather={data.weather.data?.current ?? null} envelope={data.weather} />
      <Card>
        <Eyebrow>{lang === "pt" ? "Rosa dos ventos" : "Compass"}</Eyebrow>
        <div className="mt-2 flex justify-center">
          <CompassRose
            windDirection={data.weather.data?.current?.windDirection ?? null}
            windSpeed={data.weather.data?.current?.windSpeed ?? null}
            gust={data.weather.data?.current?.windGust ?? null}
            swellDirection={data.marine.data?.current?.swellDirection ?? null}
            swellHeight={data.marine.data?.current?.swellHeight ?? null}
            currentDirection={data.marine.data?.current?.oceanCurrentDirection ?? null}
            tone={data.status.level}
            size={variant === "command" ? 190 : 220}
          />
        </div>
      </Card>
    </div>
  );

  const oceanBlock = (
    <div className="space-y-4">
      <OceanCard marine={data.marine.data?.current ?? null} envelope={data.marine} />
      <IndicatorCard indicator={data.indicators.sea} />
    </div>
  );

  const scoresBlock = (
    <div className="grid gap-4 sm:grid-cols-2">
      <IndicatorCard indicator={data.indicators.beach} />
      <IndicatorCard indicator={data.indicators.clearToday} />
      <IndicatorCard indicator={data.indicators.clearTomorrow} />
      <StormCard storm={data.indicators.storm} />
      <IndicatorCard indicator={data.indicators.wind} compact />
      <IndicatorCard indicator={data.indicators.wave} compact />
    </div>
  );

  const mapBlock = (
    <CoastMap
      alerts={[...data.alerts.local, ...data.alerts.other]}
      timeIndex={timeIndex}
      compact={variant === "command"}
    />
  );

  const timelineBlock = (
    <Timeline
      value={timeIndex}
      onChange={setTimeIndex}
      playing={playing}
      onPlayingChange={setPlaying}
      max={TIMELINE_MAX}
      hours={hourly}
      marine={marineHourly}
    />
  );

  const forecastBlock = (
    <div className="space-y-4">
      <div>
        <SectionTitle>{t("next24h")}</SectionTitle>
        <HourlyChart hours={hourly} marine={marineHourly} />
      </div>
      <div>
        <SectionTitle>{t("next7d")}</SectionTitle>
        <DailyStrip days={data.weather.data?.daily ?? []} />
      </div>
    </div>
  );

  const beachBlock = (
    <BeachPanel
      day={data.weather.data?.daily?.[0] ?? null}
      marine={data.marine.data?.current ?? null}
      sunrise={data.sunMoon.sunrise}
      sunset={data.sunMoon.sunset}
      dayLengthMinutes={data.sunMoon.dayLengthMinutes}
    />
  );

  if (variant === "command") {
    return (
      <div className="mx-auto flex max-w-[1800px] flex-col gap-4 px-3 py-4 sm:px-5">
        <Disclaimer prominent={severeNow} />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(380px,460px)]">
          <div className="flex min-w-0 flex-col gap-4">
            {statusBlock}
            {mapBlock}
            {timelineBlock}
          </div>
          <aside className="flex min-w-0 flex-col gap-4 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto xl:pr-1">
            {alertsBlock}
            {weatherBlock}
            {rainBlock}
            {windBlock}
            {oceanBlock}
            <IndicatorCard indicator={data.indicators.beach} />
            <StormCard storm={data.indicators.storm} />
            <NavyBulletinCard bulletin={data.navyBulletin} />
            <SunMoonCard data={data.sunMoon} />
          </aside>
        </div>
        <section aria-label={t("forecast")}>{forecastBlock}</section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-3 py-4 sm:px-5 sm:py-6">
      {/* 1 — overall coastal status */}
      {statusBlock}

      {/* Disclaimer: quiet normally, prominent when conditions are dangerous */}
      <Disclaimer prominent={severeNow} />

      {/* 2 — official warnings */}
      <section aria-label={t("officialWarnings")}>{alertsBlock}</section>

      {/* 3 to 6 — current weather, rain, wind, sea */}
      <section aria-label={t("now")} className="grid gap-4 lg:grid-cols-2">
        {weatherBlock}
        {rainBlock}
        {windBlock}
        {oceanBlock}
      </section>

      {/* 7 — calculated indicators */}
      <section aria-label={lang === "pt" ? "Indicadores calculados" : "Calculated indicators"}>
        <SectionTitle>
          {lang === "pt" ? "Indicadores calculados pelo aplicativo" : "Application-derived indicators"}
        </SectionTitle>
        {scoresBlock}
      </section>

      {/* 8 — map + timeline */}
      <section aria-label={t("map")} className="space-y-3">
        <SectionTitle>{t("map")}</SectionTitle>
        {mapBlock}
        {timelineBlock}
      </section>

      {/* 9 — forecast */}
      <section aria-label={t("forecast")}>{forecastBlock}</section>

      <section className="grid gap-4 lg:grid-cols-2">
        {beachBlock}
        <SunMoonCard data={data.sunMoon} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <ModelComparison />
        <HistoryCard />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <NavyBulletinCard bulletin={data.navyBulletin} />
        <CptecCard cptec={data.cptec} />
      </section>

      <section aria-label={t("watchlist")}>
        <WatchlistPanel inputs={watchInputs} />
      </section>

      {/* 10 — news and events */}
      <section className="grid gap-4 lg:grid-cols-2">
        <NewsFeed />
        <EventsList />
      </section>
    </div>
  );
}
