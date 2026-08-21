"use client";

import { Card, Eyebrow } from "@/components/ui";
import { formatTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { SunMoon } from "@/lib/sun-moon";

function MoonGlyph({ phase }: { phase: number }) {
  // Terminator drawn as an ellipse whose width follows the illuminated fraction.
  const offset = Math.cos(phase * 2 * Math.PI);
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10" aria-hidden>
      <circle cx="20" cy="20" r="16" fill="var(--surface-2)" stroke="var(--line)" />
      <clipPath id="moon-clip">
        <circle cx="20" cy="20" r="16" />
      </clipPath>
      <g clipPath="url(#moon-clip)">
        <rect
          x={phase < 0.5 ? 20 : 4}
          y="4"
          width="16"
          height="32"
          fill="var(--accent)"
          opacity="0.8"
        />
        <ellipse cx="20" cy="20" rx={Math.abs(offset) * 16} ry="16" fill={
          phase < 0.25 || phase > 0.75 ? "var(--surface-2)" : "var(--accent)"
        } opacity={phase < 0.25 || phase > 0.75 ? 1 : 0.8} />
      </g>
    </svg>
  );
}

export function SunMoonCard({ data }: { data: SunMoon }) {
  const { lang, t } = useI18n();
  const hours = data.dayLengthMinutes ? Math.floor(data.dayLengthMinutes / 60) : null;
  const minutes = data.dayLengthMinutes ? data.dayLengthMinutes % 60 : null;

  return (
    <Card>
      <Eyebrow>{t("sunMoon")}</Eyebrow>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <div>
          <dt className="eyebrow">{t("sunrise")}</dt>
          <dd className="readout text-sm text-ink">{formatTime(data.sunrise, lang)}</dd>
        </div>
        <div>
          <dt className="eyebrow">{t("sunset")}</dt>
          <dd className="readout text-sm text-ink">{formatTime(data.sunset, lang)}</dd>
        </div>
        <div>
          <dt className="eyebrow">{t("solarNoon")}</dt>
          <dd className="readout text-sm text-ink">{formatTime(data.solarNoon, lang)}</dd>
        </div>
        <div>
          <dt className="eyebrow">{t("dayLength")}</dt>
          <dd className="readout text-sm text-ink">
            {hours != null ? `${hours}h ${minutes}min` : "—"}
          </dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Crepúsculo" : "Twilight"}</dt>
          <dd className="readout text-sm text-ink">
            {formatTime(data.civilDawn, lang)} · {formatTime(data.civilDusk, lang)}
          </dd>
        </div>
        <div>
          <dt className="eyebrow">{t("illumination")}</dt>
          <dd className="readout text-sm text-ink">{data.moonIllumination}%</dd>
        </div>
      </dl>

      <div className="mt-4 flex items-center gap-3 border-t border-line pt-3">
        <MoonGlyph phase={data.moonPhase} />
        <div>
          <p className="text-sm font-medium text-ink">
            {lang === "pt" ? data.moonPhaseLabel.pt : data.moonPhaseLabel.en}
          </p>
          <p className="text-[11px] text-muted">
            {lang === "pt"
              ? "A fase da lua influencia a amplitude de maré, mas não determina a altura local. Consulte a tábua de marés oficial da Marinha."
              : "Moon phase influences tidal range but does not determine local height. Check the Navy's official tide tables."}
          </p>
        </div>
      </div>
    </Card>
  );
}
