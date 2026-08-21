"use client";

import { useEffect } from "react";
import { useNowMs } from "@/lib/browser-stores";
import { Card, Eyebrow } from "@/components/ui";
import { formatDateTime, numberOrDash } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { degToCompass, weatherCodeLabel } from "@/lib/units";
import type { ForecastHour, MarineObservation } from "@/lib/types";

const PRESETS = [0, 3, 6, 12, 24, 48, 72];

export function Timeline({
  value,
  onChange,
  playing,
  onPlayingChange,
  max,
  hours,
  marine,
}: {
  value: number;
  onChange: (value: number) => void;
  playing: boolean;
  onPlayingChange: (value: boolean) => void;
  max: number;
  hours: ForecastHour[];
  marine: MarineObservation[];
}) {
  const { lang, t } = useI18n();
  const now = useNowMs();

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      onChange(value + 1 > max ? 0 : value + 1);
    }, 700);
    return () => clearInterval(timer);
  }, [playing, value, max, onChange]);

  const nowIndex = hours.findIndex((hour) => new Date(hour.time).getTime() >= now - 1800000);
  const hour = hours[Math.max(0, nowIndex) + value] ?? null;
  const marineHour = hour
    ? marine.find((item) => item.time.slice(0, 13) === hour.time.slice(0, 13)) ?? null
    : null;

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Eyebrow>{lang === "pt" ? "Linha do tempo da previsão" : "Forecast timeline"}</Eyebrow>
        <div className="flex items-center gap-2">
          <span className="readout text-xs text-muted">
            {hour ? formatDateTime(hour.time, lang) : `+${value} h`}
          </span>
          <button
            type="button"
            onClick={() => onPlayingChange(!playing)}
            aria-pressed={playing}
            className="focus-ring rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-accent"
          >
            {playing ? t("pause") : t("play")}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETS.filter((preset) => preset <= max).map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset)}
            aria-pressed={value === preset}
            className={`focus-ring rounded-full border px-3 py-1 text-xs ${
              value === preset
                ? "border-accent bg-accent-soft text-ink"
                : "border-line text-muted hover:border-accent"
            }`}
          >
            {preset === 0 ? t("now") : `+${preset}h`}
          </button>
        ))}
      </div>

      <label className="mt-4 block">
        <span className="sr-only">
          {lang === "pt" ? "Horas à frente" : "Hours ahead"}
        </span>
        <input
          type="range"
          min={0}
          max={max}
          step={1}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="focus-ring h-2 w-full cursor-pointer appearance-none rounded-full bg-surface-2 accent-[var(--accent)]"
          aria-valuetext={hour ? formatDateTime(hour.time, lang) : `+${value} h`}
        />
      </label>

      {hour ? (
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-3 sm:grid-cols-5">
          <div>
            <dt className="eyebrow">{lang === "pt" ? "Temperatura" : "Temperature"}</dt>
            <dd className="readout text-sm text-ink">{numberOrDash(hour.temperature, 1, " °C")}</dd>
          </div>
          <div>
            <dt className="eyebrow">{lang === "pt" ? "Vento" : "Wind"}</dt>
            <dd className="readout text-sm text-ink">
              {numberOrDash(hour.windSpeed, 0, " km/h")} {degToCompass(hour.windDirection)}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">{lang === "pt" ? "Chuva" : "Rain"}</dt>
            <dd className="readout text-sm text-ink">
              {numberOrDash(hour.precipitationProbability, 0, "%")} ·{" "}
              {numberOrDash(hour.precipitation, 1, " mm")}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">{lang === "pt" ? "Onda" : "Wave"}</dt>
            <dd className="readout text-sm text-ink">
              {numberOrDash(marineHour?.waveHeight ?? null, 1, " m")}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">{lang === "pt" ? "Condição" : "Condition"}</dt>
            <dd className="truncate text-sm text-ink" title={weatherCodeLabel(hour.weatherCode, lang)}>
              {weatherCodeLabel(hour.weatherCode, lang)}
            </dd>
          </div>
        </dl>
      ) : null}
    </Card>
  );
}
