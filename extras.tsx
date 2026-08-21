"use client";

import { Card, DataClassTag, Eyebrow, Skeleton, Unavailable } from "@/components/ui";
import { formatDayMonth, numberOrDash, relativeAge } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useLiveData } from "@/lib/use-live-data";
import type { ModelDayComparison } from "@/lib/providers/open-meteo-models";
import type { HistoryComparison } from "@/lib/providers/open-meteo-history";
import type { MeteoromarinhaBulletin } from "@/lib/providers/marinha";
import type { CptecBundle } from "@/lib/providers/cptec";

type ModelsPayload = {
  rows: ModelDayComparison[];
  models: string[];
  confidence?: { level: string; label: { pt: string; en: string }; detail: { pt: string; en: string } };
  retrievedAt?: string;
  error?: string;
};

const AGREEMENT_TONE: Record<string, string> = {
  high: "bg-status-normal",
  medium: "bg-status-attention",
  low: "bg-status-severe",
  unknown: "bg-line-strong",
};

const VARIABLE_LABEL: Record<ModelDayComparison["variable"], { pt: string; en: string }> = {
  temperature: { pt: "Temperatura máxima", en: "Max temperature" },
  precipitation: { pt: "Precipitação", en: "Precipitation" },
  wind: { pt: "Vento máximo", en: "Max wind" },
};

export function ModelComparison() {
  const { lang, pick, t } = useI18n();
  const { data, loading, error } = useLiveData<ModelsPayload>("/api/models", 60 * 60 * 1000);
  const variables: ModelDayComparison["variable"][] = ["temperature", "precipitation", "wind"];

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>{t("modelComparison")}</Eyebrow>
        {data?.confidence ? (
          <span className="flex items-center gap-2 text-xs">
            <span
              aria-hidden
              className={`h-2 w-2 rounded-full ${AGREEMENT_TONE[data.confidence.level] ?? "bg-line-strong"}`}
            />
            <span className="text-muted">
              {t("agreement")}: <strong className="text-ink">{pick(data.confidence.label)}</strong>
            </span>
          </span>
        ) : null}
      </div>

      {loading && !data ? <Skeleton className="mt-3 h-40" /> : null}
      {(error || data?.error) && !data?.rows?.length ? (
        <div className="mt-3">
          <Unavailable message={t("unavailable")} detail={error ?? data?.error} />
        </div>
      ) : null}

      {data?.rows?.length ? (
        <div className="mt-3 space-y-4">
          {variables.map((variable) => {
            const rows = data.rows.filter((row) => row.variable === variable).slice(0, 5);
            if (rows.length === 0) return null;
            return (
              <div key={variable}>
                <p className="eyebrow mb-1">{VARIABLE_LABEL[variable][lang]}</p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[420px] text-xs">
                    <thead>
                      <tr className="text-left text-muted">
                        <th scope="col" className="py-1 pr-2 font-medium">
                          {lang === "pt" ? "Dia" : "Day"}
                        </th>
                        {rows[0].values.map((value) => (
                          <th key={value.model} scope="col" className="py-1 pr-2 font-medium">
                            {value.label}
                          </th>
                        ))}
                        <th scope="col" className="py-1 font-medium">
                          {lang === "pt" ? "Dispersão" : "Spread"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr key={`${row.variable}-${row.date}`} className="border-t border-line">
                          <th scope="row" className="readout py-1.5 pr-2 text-left font-normal text-muted">
                            {formatDayMonth(row.date, lang)}
                          </th>
                          {row.values.map((value) => (
                            <td key={value.model} className="readout py-1.5 pr-2 text-ink">
                              {numberOrDash(value.value, variable === "temperature" ? 1 : 1)}
                            </td>
                          ))}
                          <td className="py-1.5">
                            <span className="flex items-center gap-1.5">
                              <span
                                aria-hidden
                                className={`h-2 w-2 rounded-full ${AGREEMENT_TONE[row.agreement]}`}
                              />
                              <span className="readout text-muted">
                                {numberOrDash(row.spread, 1, ` ${row.unit}`)}
                              </span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
          {data.confidence ? (
            <p className="text-[11px] text-muted">{pick(data.confidence.detail)}</p>
          ) : null}
          <p className="text-[11px] text-muted">
            {lang === "pt"
              ? "Quando os modelos divergem, a previsão para o período é menos confiável — útil quando uma frente fria se aproxima."
              : "When the models diverge, the forecast for that period is less reliable — useful when a cold front approaches."}
          </p>
        </div>
      ) : null}
    </Card>
  );
}

export function HistoryCard() {
  const { lang, t } = useI18n();
  const { data, loading, error } = useLiveData<HistoryComparison & { error?: string; retrievedAt?: string }>(
    "/api/history",
    6 * 60 * 60 * 1000,
  );

  return (
    <Card>
      <Eyebrow>{t("history")}</Eyebrow>
      {loading && !data ? <Skeleton className="mt-3 h-24" /> : null}
      {(error || data?.error) && !data?.yesterday ? (
        <div className="mt-3">
          <Unavailable message={t("unavailable")} detail={error ?? data?.error} />
        </div>
      ) : null}

      {data?.yesterday ? (
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <div>
            <dt className="eyebrow">{lang === "pt" ? "Ontem (máx.)" : "Yesterday (max)"}</dt>
            <dd className="readout text-sm text-ink">
              {numberOrDash(data.yesterday.tempMax, 1, " °C")}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">{lang === "pt" ? "Ontem (chuva)" : "Yesterday (rain)"}</dt>
            <dd className="readout text-sm text-ink">{numberOrDash(data.yesterday.rain, 1, " mm")}</dd>
          </div>
          <div>
            <dt className="eyebrow">{lang === "pt" ? "Média 7 dias" : "7-day mean"}</dt>
            <dd className="readout text-sm text-ink">{numberOrDash(data.lastWeekMeanMax, 1, " °C")}</dd>
          </div>
          <div className="col-span-2 sm:col-span-3">
            <dt className="eyebrow">
              {lang === "pt"
                ? `Climatologia do mês (${data.climatologyYears} anos)`
                : `Monthly climatology (${data.climatologyYears} years)`}
            </dt>
            <dd className="readout text-sm text-ink">
              {numberOrDash(data.climatologyMonthlyMeanMax, 1, " °C")}
              {data.climatologyMonthlyMeanMax != null && data.yesterday.tempMax != null ? (
                <span className="ml-2 text-muted">
                  {data.yesterday.tempMax - data.climatologyMonthlyMeanMax > 0 ? "+" : ""}
                  {(data.yesterday.tempMax - data.climatologyMonthlyMeanMax).toFixed(1)} °C{" "}
                  {lang === "pt" ? "vs. normal" : "vs. normal"}
                </span>
              ) : null}
            </dd>
          </div>
        </dl>
      ) : null}

      {data ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2 text-[11px] text-muted">
          <DataClassTag dataClass="model-derived" />
          {data.note}
          {data.retrievedAt ? <span>· {relativeAge(data.retrievedAt, lang)}</span> : null}
        </p>
      ) : null}
    </Card>
  );
}

export function NavyBulletinCard({ bulletin }: { bulletin: MeteoromarinhaBulletin | null }) {
  const { lang } = useI18n();
  return (
    <Card>
      <Eyebrow>
        {lang === "pt"
          ? "Meteoromarinha — Área Charlie (24 h)"
          : "Meteoromarinha — Charlie area (24 h)"}
      </Eyebrow>
      {bulletin?.text ? (
        <p className="readout mt-3 whitespace-pre-wrap rounded-lg bg-surface-2 p-3 text-[11px] leading-relaxed text-ink">
          {bulletin.text}
        </p>
      ) : (
        <p className="mt-3 text-sm text-muted">
          {lang === "pt"
            ? "Boletim não disponível no momento. Consulte diretamente o site do CHM."
            : "Bulletin unavailable right now. Check the CHM site directly."}
        </p>
      )}
      <p className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2 text-[11px] text-muted">
        <DataClassTag dataClass="forecast" />
        {lang === "pt"
          ? "Boletim oficial do Serviço Meteorológico Marinho para a subárea costeira que contém Bertioga."
          : "Official Marine Meteorological Service bulletin for the coastal sub-area containing Bertioga."}
        <a
          className="text-accent underline underline-offset-4"
          href={bulletin?.link ?? "https://www.marinha.mil.br/chm"}
          target="_blank"
          rel="noreferrer noopener"
        >
          CHM →
        </a>
      </p>
    </Card>
  );
}

export function CptecCard({ cptec }: { cptec: CptecBundle | null }) {
  const { lang } = useI18n();
  if (!cptec) {
    return (
      <Card>
        <Eyebrow>CPTEC / INPE</Eyebrow>
        <p className="mt-3 text-sm text-muted">
          {lang === "pt"
            ? "Integração CPTEC indisponível no momento — o restante do painel não é afetado."
            : "CPTEC integration unavailable right now — the rest of the dashboard is unaffected."}
        </p>
      </Card>
    );
  }
  return (
    <Card>
      <Eyebrow>
        CPTEC / INPE — {cptec.cityName}
        {cptec.updatedAt ? ` · ${cptec.updatedAt}` : ""}
      </Eyebrow>
      <ul className="mt-3 divide-y divide-line">
        {cptec.days.slice(0, 5).map((day) => (
          <li key={day.date} className="flex items-center justify-between gap-3 py-2 text-xs">
            <span className="readout w-20 shrink-0 text-muted">{day.date}</span>
            <span className="min-w-0 flex-1 truncate text-ink">{day.condition}</span>
            <span className="readout shrink-0 text-ink">
              {numberOrDash(day.tempMin, 0)}° / {numberOrDash(day.tempMax, 0)}°
            </span>
          </li>
        ))}
      </ul>
      {cptec.waves.length > 0 ? (
        <div className="mt-3 border-t border-line pt-2">
          <p className="eyebrow mb-1">{lang === "pt" ? "Ondas (CPTEC)" : "Waves (CPTEC)"}</p>
          <ul className="space-y-1 text-xs text-muted">
            {cptec.waves.slice(0, 3).map((wave, index) => (
              <li key={`${wave.date}-${index}`} className="flex justify-between gap-2">
                <span className="readout">{wave.date}</span>
                <span className="truncate text-ink">
                  {wave.agitation} · {numberOrDash(wave.waveHeight, 1, " m")} {wave.waveDirection}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="mt-3 text-[11px] text-muted">
        {lang === "pt"
          ? "Referência meteorológica brasileira adicional, usada para comparação com o modelo principal."
          : "Additional Brazilian meteorological reference, used to compare against the primary model."}
      </p>
    </Card>
  );
}
