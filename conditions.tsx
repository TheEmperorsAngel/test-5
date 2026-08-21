"use client";

import { Card, Eyebrow, InfoPopover, ProvenanceLine, Readout, Unavailable } from "@/components/ui";
import { formatTime, numberOrDash, relativeAge } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { degToCompass, kmhToKnots, weatherCodeLabel } from "@/lib/units";
import type {
  Envelope,
  ForecastHour,
  MarineObservation,
  WeatherObservation,
} from "@/lib/types";
import type { RainBucket } from "@/lib/services/overview";

function Item({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="eyebrow">{label}</dt>
      <dd className="readout mt-0.5 truncate text-sm font-medium text-ink" title={hint ?? value}>
        {value}
      </dd>
    </div>
  );
}

function uvBand(uv: number | null, lang: "pt" | "en"): string {
  if (uv == null) return "—";
  const bands: Array<[number, string, string]> = [
    [3, "Baixo", "Low"],
    [6, "Moderado", "Moderate"],
    [8, "Alto", "High"],
    [11, "Muito alto", "Very high"],
  ];
  for (const [limit, pt, en] of bands) {
    if (uv < limit) return `${uv.toFixed(1)} ${lang === "pt" ? pt : en}`;
  }
  return `${uv.toFixed(1)} ${lang === "pt" ? "Extremo" : "Extreme"}`;
}

export function WeatherCard({
  weather,
  envelope,
}: {
  weather: WeatherObservation | null;
  envelope: Envelope<unknown>;
}) {
  const { lang, t } = useI18n();
  if (!weather) {
    return (
      <Card>
        <Eyebrow>{t("weather")}</Eyebrow>
        <div className="mt-3">
          <Unavailable message={t("unavailable")} detail={envelope.provenance.error} />
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <Eyebrow>{t("weather")}</Eyebrow>
        <span className="text-[11px] text-muted">{formatTime(weather.time, lang)}</span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <Readout value={numberOrDash(weather.temperature, 1)} unit="°C" size="xl" />
        <p className="pb-2 text-right text-sm text-muted">
          {weatherCodeLabel(weather.weatherCode, lang)}
        </p>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Item label={t("feelsLike")} value={numberOrDash(weather.apparentTemperature, 1, " °C")} />
        <Item label={t("humidity")} value={numberOrDash(weather.humidity, 0, " %")} />
        <Item label={t("dewPoint")} value={numberOrDash(weather.dewPoint, 1, " °C")} />
        <Item
          label={t("pressure")}
          value={numberOrDash(weather.pressure, 0, " hPa")}
          hint={
            weather.pressureTrend3h != null
              ? `${weather.pressureTrend3h > 0 ? "+" : ""}${weather.pressureTrend3h.toFixed(1)} hPa / 3 h`
              : undefined
          }
        />
        <Item
          label={t("visibility")}
          value={
            weather.visibility == null ? "—" : `${(weather.visibility / 1000).toFixed(1)} km`
          }
        />
        <Item label={t("uv")} value={uvBand(weather.uvIndex, lang)} />
        <Item label={t("cloudCover")} value={numberOrDash(weather.cloudCover, 0, " %")} />
        <Item
          label={lang === "pt" ? "Tendência 3 h" : "3 h trend"}
          value={
            weather.pressureTrend3h == null
              ? "—"
              : `${weather.pressureTrend3h > 0 ? "+" : ""}${weather.pressureTrend3h.toFixed(1)} hPa`
          }
        />
        <Item
          label={lang === "pt" ? "Radiação" : "Radiation"}
          value={numberOrDash(weather.shortwaveRadiation, 0, " W/m²")}
        />
      </dl>
      <ProvenanceLine provenance={envelope.provenance} freshness={envelope.freshness} />
    </Card>
  );
}

export function WindCard({
  weather,
  envelope,
}: {
  weather: WeatherObservation | null;
  envelope: Envelope<unknown>;
}) {
  const { lang, t } = useI18n();
  if (!weather) {
    return (
      <Card>
        <Eyebrow>{t("wind")}</Eyebrow>
        <div className="mt-3">
          <Unavailable message={t("unavailable")} detail={envelope.provenance.error} />
        </div>
      </Card>
    );
  }
  const knots = kmhToKnots(weather.windSpeed);
  return (
    <Card>
      <Eyebrow>{t("wind")}</Eyebrow>
      <div className="mt-2 flex items-end gap-4">
        <Readout value={numberOrDash(weather.windSpeed, 0)} unit="km/h" size="lg" />
        <div className="pb-2">
          <p className="readout text-lg font-semibold text-ink">
            {degToCompass(weather.windDirection)}
          </p>
          <p className="text-[11px] text-muted">
            {weather.windDirection == null ? "—" : `${Math.round(weather.windDirection)}°`}
          </p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
        <Item label={t("gusts")} value={numberOrDash(weather.windGust, 0, " km/h")} />
        <Item label={lang === "pt" ? "Em nós" : "In knots"} value={numberOrDash(knots, 0, " kn")} />
      </dl>
      <ProvenanceLine provenance={envelope.provenance} freshness={envelope.freshness} />
    </Card>
  );
}

export function RainCard({
  buckets,
  current,
  nextHour,
  envelope,
}: {
  buckets: RainBucket[];
  current: WeatherObservation | null;
  nextHour: ForecastHour | null;
  envelope: Envelope<unknown>;
}) {
  const { lang, t } = useI18n();
  return (
    <Card>
      <div className="flex items-start justify-between">
        <Eyebrow>{t("rain")}</Eyebrow>
        <InfoPopover
          label={lang === "pt" ? "Como a chuva é agregada" : "How rain is aggregated"}
          title={t("method")}
        >
          {lang === "pt"
            ? "Somatório do acumulado horário previsto e probabilidade máxima em cada janela, a partir do modelo horário do Open-Meteo."
            : "Sum of forecast hourly accumulation and peak probability in each window, from the Open-Meteo hourly model."}
        </InfoPopover>
      </div>
      <div className="mt-2 flex items-end gap-4">
        <Readout value={numberOrDash(current?.precipitation ?? 0, 1)} unit="mm/h" size="lg" />
        <p className="pb-2 text-sm text-muted">
          {lang === "pt" ? "Próxima hora" : "Next hour"}:{" "}
          <span className="readout font-semibold text-ink">
            {numberOrDash(nextHour?.precipitationProbability ?? null, 0, "%")}
          </span>
        </p>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-x-3 gap-y-3 sm:grid-cols-4">
        {buckets.map((bucket) => (
          <div key={bucket.hours}>
            <dt className="eyebrow">{bucket.label}</dt>
            <dd className="readout mt-0.5 text-sm font-medium text-ink">
              {numberOrDash(bucket.totalMm, 1, " mm")}
            </dd>
            <dd className="text-[11px] text-muted">
              {numberOrDash(bucket.maxProbability, 0, "%")}
            </dd>
          </div>
        ))}
      </dl>
      <ProvenanceLine provenance={envelope.provenance} freshness={envelope.freshness} />
    </Card>
  );
}

export function OceanCard({
  marine,
  envelope,
}: {
  marine: MarineObservation | null;
  envelope: Envelope<unknown>;
}) {
  const { lang, t } = useI18n();
  if (!marine) {
    return (
      <Card>
        <Eyebrow>{t("ocean")}</Eyebrow>
        <div className="mt-3">
          <Unavailable message={t("unavailable")} detail={envelope.provenance.error} />
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-start justify-between">
        <Eyebrow>{t("ocean")}</Eyebrow>
        <span className="text-[11px] text-muted">{relativeAge(marine.time, lang)}</span>
      </div>
      <div className="mt-2 flex items-end gap-5">
        <Readout value={numberOrDash(marine.waveHeight, 1)} unit="m" size="lg" />
        <div className="pb-2">
          <p className="readout text-lg font-semibold text-ink">
            {numberOrDash(marine.seaSurfaceTemperature, 1, " °C")}
          </p>
          <p className="text-[11px] text-muted">{t("waterTemp")}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Item label={t("wavePeriod")} value={numberOrDash(marine.wavePeriod, 0, " s")} />
        <Item
          label={lang === "pt" ? "Direção da onda" : "Wave direction"}
          value={degToCompass(marine.waveDirection)}
        />
        <Item
          label={t("swell")}
          value={`${numberOrDash(marine.swellHeight, 1, " m")} ${degToCompass(marine.swellDirection)}`}
        />
        <Item
          label={lang === "pt" ? "Período do swell" : "Swell period"}
          value={numberOrDash(marine.swellPeriod, 0, " s")}
        />
        <Item
          label={lang === "pt" ? "Vaga de vento" : "Wind wave"}
          value={numberOrDash(marine.windWaveHeight, 1, " m")}
        />
        <Item
          label={t("current")}
          value={`${numberOrDash(marine.oceanCurrentVelocity, 2, " m/s")} ${degToCompass(
            marine.oceanCurrentDirection,
          )}`}
        />
        <Item label={t("seaLevel")} value={numberOrDash(marine.seaLevelHeightMsl, 2, " m")} />
        {marine.secondarySwellHeight != null ? (
          <Item
            label={lang === "pt" ? "Swell secundário" : "Secondary swell"}
            value={`${numberOrDash(marine.secondarySwellHeight, 1, " m")} ${degToCompass(
              marine.secondarySwellDirection,
            )}`}
          />
        ) : null}
      </dl>
      <p className="mt-3 rounded-lg bg-surface-2 p-2 text-[11px] leading-relaxed text-muted">
        {lang === "pt"
          ? "Correntes, maré e nível do mar vêm de modelos numéricos globais e perdem precisão junto à costa. Não são medições com qualidade náutica."
          : "Currents, tide and sea level come from global numerical models and lose accuracy near the shoreline. They are not navigation-grade measurements."}
      </p>
      <ProvenanceLine provenance={envelope.provenance} freshness={envelope.freshness} />
    </Card>
  );
}
