"use client";

import { CompassRose } from "@/components/compass-rose";
import { formatLongDate, formatTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { CoastalStatus, MarineObservation, WeatherObservation } from "@/lib/types";

const TONE: Record<CoastalStatus["level"], "normal" | "attention" | "elevated" | "severe"> = {
  normal: "normal",
  attention: "attention",
  elevated: "elevated",
  severe: "severe",
};

const SYMBOL: Record<CoastalStatus["level"], string> = {
  normal: "●",
  attention: "▲",
  elevated: "▲▲",
  severe: "■",
};

export function StatusHeader({
  status,
  weather,
  marine,
  generatedAt,
  locationLabel,
  resolved,
  sector,
}: {
  status: CoastalStatus;
  weather: WeatherObservation | null;
  marine: MarineObservation | null;
  generatedAt: string;
  locationLabel: string;
  resolved: boolean;
  sector: string;
}) {
  const { lang, pick, t } = useI18n();
  const tone = TONE[status.level];
  const unknown = status.dataAvailable === false;

  return (
    <header className="card overflow-hidden">
      <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <p className="eyebrow">{t("overallStatus")}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Riviera de São Lourenço
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            {formatLongDate(generatedAt, lang)} · {formatTime(generatedAt, lang)} ·{" "}
            {lang === "pt" ? "Horário de Brasília" : "Brasília time"}
          </p>

          <div
            className={`mt-4 inline-flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2`}
          >
            <span
              aria-hidden
              className={`h-3 w-3 rounded-full ${
                unknown ? "bg-line-strong" : `bg-status-${tone}`
              } ${!unknown && status.level === "severe" ? "alert-pulse" : ""}`}
            />
            <span
              className={`readout text-xs ${unknown ? "text-muted" : `status-${tone}`}`}
              aria-hidden
            >
              {unknown ? "?" : SYMBOL[status.level]}
            </span>
            <span className="text-base font-semibold text-ink">{pick(status.label)}</span>
          </div>

          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">{pick(status.reason)}</p>

          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-muted sm:max-w-md">
            <div>
              <dt className="eyebrow">{lang === "pt" ? "Coordenadas" : "Coordinates"}</dt>
              <dd className="readout mt-0.5 text-ink">
                {locationLabel}
                {resolved ? "" : lang === "pt" ? " (aproximado)" : " (approximate)"}
              </dd>
            </div>
            <div>
              <dt className="eyebrow">{lang === "pt" ? "Setor METAREA V" : "METAREA V sector"}</dt>
              <dd className="mt-0.5 text-ink">{sector}</dd>
            </div>
          </dl>
        </div>

        <CompassRose
          windDirection={weather?.windDirection ?? null}
          windSpeed={weather?.windSpeed ?? null}
          gust={weather?.windGust ?? null}
          swellDirection={marine?.swellDirection ?? null}
          swellHeight={marine?.swellHeight ?? null}
          currentDirection={marine?.oceanCurrentDirection ?? null}
          tone={tone}
        />
      </div>
    </header>
  );
}
