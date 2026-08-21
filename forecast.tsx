"use client";

import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, Eyebrow } from "@/components/ui";
import { formatDayMonth, formatTime, formatWeekday, numberOrDash } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { degToCompass, weatherCodeLabel } from "@/lib/units";
import type { ForecastDay, ForecastHour, MarineObservation } from "@/lib/types";

export function HourlyChart({
  hours,
  marine,
}: {
  hours: ForecastHour[];
  marine: MarineObservation[];
}) {
  const { lang, t } = useI18n();
  const marineByTime = new Map(marine.map((item) => [item.time.slice(0, 13), item]));
  const data = hours.slice(0, 25).map((hour) => ({
    time: formatTime(hour.time, lang),
    temperature: hour.temperature,
    probability: hour.precipitationProbability,
    precipitation: hour.precipitation,
    wind: hour.windSpeed,
    gust: hour.windGust,
    wave: marineByTime.get(hour.time.slice(0, 13))?.waveHeight ?? null,
  }));

  return (
    <Card>
      <Eyebrow>{t("next24h")}</Eyebrow>
      <div className="mt-3 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="var(--grid)" vertical={false} />
            <XAxis
              dataKey="time"
              tick={{ fill: "var(--muted)", fontSize: 10 }}
              interval={3}
              tickLine={false}
              axisLine={{ stroke: "var(--line)" }}
            />
            <YAxis
              yAxisId="left"
              tick={{ fill: "var(--muted)", fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={40}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 100]}
              tick={{ fill: "var(--muted)", fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              width={32}
            />
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: 12,
                fontSize: 12,
                color: "var(--text)",
              }}
            />
            <Bar
              yAxisId="right"
              dataKey="probability"
              name={lang === "pt" ? "Prob. chuva (%)" : "Rain prob. (%)"}
              fill="var(--accent)"
              opacity={0.28}
              radius={[3, 3, 0, 0]}
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="wave"
              name={lang === "pt" ? "Onda (m)" : "Wave (m)"}
              stroke="var(--accent)"
              fill="var(--accent)"
              fillOpacity={0.12}
              strokeWidth={1}
            />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="temperature"
              name={lang === "pt" ? "Temp. (°C)" : "Temp. (°C)"}
              stroke="var(--status-elevated)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="wind"
              name={lang === "pt" ? "Vento (km/h)" : "Wind (km/h)"}
              stroke="var(--muted)"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        {lang === "pt"
          ? "Temperatura, vento e onda no eixo à esquerda; probabilidade de chuva à direita."
          : "Temperature, wind and wave on the left axis; rain probability on the right."}
      </p>
    </Card>
  );
}

export function DailyStrip({ days }: { days: ForecastDay[] }) {
  const { lang, t } = useI18n();
  const week = days.slice(0, 7);
  const extended = days.slice(7, 16);

  return (
    <Card>
      <Eyebrow>{t("next7d")}</Eyebrow>
      <ul className="mt-3 divide-y divide-line">
        {week.map((day) => (
          <li key={day.date} className="flex items-center gap-3 py-2.5">
            <div className="w-16 shrink-0">
              <p className="text-sm font-medium capitalize text-ink">
                {formatWeekday(day.date, lang)}
              </p>
              <p className="readout text-[11px] text-muted">{formatDayMonth(day.date, lang)}</p>
            </div>
            <p className="min-w-0 flex-1 truncate text-xs text-muted">
              {weatherCodeLabel(day.weatherCode, lang)}
            </p>
            <p className="readout w-16 shrink-0 text-right text-xs text-muted">
              {numberOrDash(day.precipitationProbabilityMax, 0, "%")}
            </p>
            <p className="readout w-16 shrink-0 text-right text-xs text-muted">
              {numberOrDash(day.precipitationSum, 1, " mm")}
            </p>
            <p className="readout w-20 shrink-0 text-right text-sm font-medium text-ink">
              {numberOrDash(day.tempMin, 0)}° / {numberOrDash(day.tempMax, 0)}°
            </p>
          </li>
        ))}
      </ul>

      {extended.length > 0 ? (
        <details className="mt-3">
          <summary className="focus-ring cursor-pointer text-xs font-semibold text-accent">
            {t("extended")} ({extended.length} {lang === "pt" ? "dias" : "days"})
          </summary>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {lang === "pt"
              ? "A confiança da previsão cai com o tempo. Além de 7 dias, use apenas como tendência."
              : "Forecast confidence declines with lead time. Beyond 7 days, treat as trend only."}
          </p>
          <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {extended.map((day) => (
              <li key={day.date} className="card-quiet p-2 text-center">
                <p className="readout text-[11px] text-muted">{formatDayMonth(day.date, lang)}</p>
                <p className="readout mt-1 text-sm font-medium text-ink">
                  {numberOrDash(day.tempMax, 0)}°
                </p>
                <p className="readout text-[11px] text-muted">
                  {numberOrDash(day.precipitationProbabilityMax, 0, "%")}
                </p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Card>
  );
}

export function BeachPanel({
  day,
  marine,
  sunrise,
  sunset,
  dayLengthMinutes,
}: {
  day: ForecastDay | null;
  marine: MarineObservation | null;
  sunrise: string | null;
  sunset: string | null;
  dayLengthMinutes: number | null;
}) {
  const { lang } = useI18n();
  return (
    <Card>
      <Eyebrow>{lang === "pt" ? "Praia da Riviera" : "Riviera beach"}</Eyebrow>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Máxima" : "High"}</dt>
          <dd className="readout text-sm text-ink">{numberOrDash(day?.tempMax ?? null, 0, " °C")}</dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "UV máximo" : "Peak UV"}</dt>
          <dd className="readout text-sm text-ink">{numberOrDash(day?.uvIndexMax ?? null, 1)}</dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Água" : "Water"}</dt>
          <dd className="readout text-sm text-ink">
            {numberOrDash(marine?.seaSurfaceTemperature ?? null, 1, " °C")}
          </dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Onda" : "Wave"}</dt>
          <dd className="readout text-sm text-ink">
            {numberOrDash(marine?.waveHeight ?? null, 1, " m")} {degToCompass(marine?.waveDirection ?? null)}
          </dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Nascer/pôr" : "Sunrise/sunset"}</dt>
          <dd className="readout text-sm text-ink">
            {formatTime(sunrise, lang)} · {formatTime(sunset, lang)}
          </dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Duração do dia" : "Day length"}</dt>
          <dd className="readout text-sm text-ink">
            {dayLengthMinutes
              ? `${Math.floor(dayLengthMinutes / 60)}h ${dayLengthMinutes % 60}min`
              : "—"}
          </dd>
        </div>
      </dl>
      <p className="mt-3 rounded-lg bg-surface-2 p-2 text-[11px] leading-relaxed text-muted">
        {lang === "pt"
          ? "Balneabilidade (qualidade da água para banho) não é exibida: exigiria boletim oficial da CETESB. Não é possível inferir contaminação bacteriológica a partir de dados meteorológicos."
          : "Bathing water quality is not shown: it would require the official CETESB bulletin. Bacterial contamination cannot be inferred from weather data."}
      </p>
    </Card>
  );
}
