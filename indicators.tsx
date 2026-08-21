"use client";

import { Card, DataClassTag, Eyebrow, InfoPopover, ScoreRing } from "@/components/ui";
import { formatTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Indicator } from "@/lib/types";
import type { StormRisk, RainArrival } from "@/lib/indicators/storm-risk";

function toneFor(indicator: Indicator): "normal" | "attention" | "elevated" | "severe" {
  const inverted = indicator.id === "beach-score" || indicator.id === "clear-day";
  const score = indicator.score ?? 0;
  const value = inverted ? 100 - score : score;
  if (value >= 70) return "severe";
  if (value >= 45) return "elevated";
  if (value >= 22) return "attention";
  return "normal";
}

export function IndicatorCard({
  indicator,
  compact = false,
}: {
  indicator: Indicator;
  compact?: boolean;
}) {
  const { lang, pick, t } = useI18n();
  const tone = toneFor(indicator);

  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2">
        <Eyebrow>{pick(indicator.label)}</Eyebrow>
        <InfoPopover label={`${pick(indicator.label)} — ${t("method")}`} title={t("method")}>
          <span className="block">{pick(indicator.method)}</span>
          {indicator.inputsMissing.length > 0 ? (
            <span className="mt-2 block text-muted">
              {lang === "pt" ? "Variáveis ausentes: " : "Missing variables: "}
              {indicator.inputsMissing.join(", ")}
            </span>
          ) : null}
        </InfoPopover>
      </div>

      <div className="mt-3">
        <ScoreRing score={indicator.score} level={pick(indicator.level)} tone={tone} />
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted">{pick(indicator.summary)}</p>

      {!compact && indicator.factors.length > 0 ? (
        <ul className="mt-3 space-y-1.5 border-t border-line pt-3">
          {indicator.factors.slice(0, 6).map((factor, index) => (
            <li
              key={`${factor.label.pt}-${index}`}
              className="flex items-baseline justify-between gap-3 text-xs"
            >
              <span className="flex min-w-0 items-baseline gap-1.5 text-muted">
                <span
                  aria-hidden
                  className={
                    factor.impact === "positive"
                      ? "status-normal"
                      : factor.impact === "negative"
                        ? "status-severe"
                        : "text-muted"
                  }
                >
                  {factor.impact === "positive" ? "+" : factor.impact === "negative" ? "−" : "·"}
                </span>
                <span className="truncate">{pick(factor.label)}</span>
              </span>
              <span className="readout shrink-0 font-medium text-ink">{factor.value}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-auto pt-3">
        <DataClassTag dataClass={indicator.dataClass} />
      </div>
    </Card>
  );
}

export function StormCard({ storm }: { storm: StormRisk }) {
  const { lang, pick, t } = useI18n();
  const tone = toneFor(storm);
  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <Eyebrow>{pick(storm.label)}</Eyebrow>
        <InfoPopover label={`${pick(storm.label)} — ${t("method")}`} title={t("method")}>
          {pick(storm.method)}
        </InfoPopover>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <ScoreRing score={storm.score} level={pick(storm.level)} tone={tone} />
        <div className="min-w-40 flex-1">
          <p className="text-sm text-muted">{pick(storm.summary)}</p>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            <div>
              <dt className="eyebrow">{lang === "pt" ? "Janela provável" : "Likely window"}</dt>
              <dd className="readout text-ink">
                {storm.window.startsAt
                  ? `${formatTime(storm.window.startsAt, lang)}–${formatTime(storm.window.endsAt, lang)}`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="eyebrow">{lang === "pt" ? "Duração" : "Duration"}</dt>
              <dd className="readout text-ink">
                {storm.window.durationHours ? `${storm.window.durationHours} h` : "—"}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="eyebrow">{lang === "pt" ? "Ameaça principal" : "Primary hazard"}</dt>
              <dd className="text-ink">
                {storm.window.primaryHazard ? pick(storm.window.primaryHazard) : "—"}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <ul className="mt-3 space-y-1.5 border-t border-line pt-3">
        {storm.factors.map((factor, index) => (
          <li
            key={`${factor.label.pt}-${index}`}
            className="flex items-baseline justify-between gap-3 text-xs"
          >
            <span className="truncate text-muted">{pick(factor.label)}</span>
            <span className="readout shrink-0 font-medium text-ink">{factor.value}</span>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-[11px] text-muted">
        {lang === "pt"
          ? "Indicador probabilístico. O aplicativo não afirma que tempestades severas irão ocorrer."
          : "Probabilistic indicator. The app never states that severe storms will occur."}
      </p>
    </Card>
  );
}

export function RainArrivalStrip({ arrival }: { arrival: RainArrival }) {
  const { lang } = useI18n();
  if (!arrival.startsAt) {
    return (
      <p className="card-quiet p-3 text-sm text-muted">
        {lang === "pt"
          ? "Sem chuva significativa prevista nas próximas 12 horas."
          : "No significant rain expected in the next 12 hours."}
      </p>
    );
  }
  const hours = Math.floor((arrival.minutesAway ?? 0) / 60);
  const minutes = (arrival.minutesAway ?? 0) % 60;
  return (
    <p className="card-quiet p-3 text-sm text-ink">
      <span className="eyebrow mr-2">{lang === "pt" ? "Chegada da chuva" : "Rain arrival"}</span>
      {lang === "pt" ? "Prevista para " : "Expected at "}
      <span className="readout font-semibold">{formatTime(arrival.startsAt, lang)}</span>
      {" · "}
      {hours > 0 ? `${hours} h ` : ""}
      {minutes} min
      {arrival.probability != null ? ` · ${Math.round(arrival.probability)}%` : ""}
      {arrival.expectedMm != null ? ` · ${arrival.expectedMm.toFixed(1)} mm` : ""}
    </p>
  );
}
