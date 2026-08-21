"use client";

import { COAST_FACING_DEG } from "@/lib/config";
import { useI18n } from "@/lib/i18n";
import { degToCompass } from "@/lib/units";

type Props = {
  windDirection: number | null;
  windSpeed: number | null;
  gust: number | null;
  swellDirection: number | null;
  swellHeight: number | null;
  currentDirection: number | null;
  tone: "normal" | "attention" | "elevated" | "severe";
  size?: number;
};

const R = 92;
const CENTER = 100;

function polar(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CENTER + radius * Math.cos(rad), y: CENTER + radius * Math.sin(rad) };
}

/**
 * "Rosa da Riviera" — the shoreline of Riviera de São Lourenço faces ~160°,
 * so the beach is drawn in its true orientation and every vector is read
 * against it: wind from the sea, swell arriving, current running along shore.
 */
export function CompassRose({
  windDirection,
  windSpeed,
  gust,
  swellDirection,
  swellHeight,
  currentDirection,
  tone,
  size = 200,
}: Props) {
  const { lang } = useI18n();
  const shoreAzimuth = COAST_FACING_DEG - 90; // shoreline runs perpendicular to the facing
  const shoreA = polar(shoreAzimuth, R);
  const shoreB = polar(shoreAzimuth + 180, R);
  const landPoint = polar(COAST_FACING_DEG + 180, R * 0.82);

  const ticks = Array.from({ length: 16 }, (_, index) => index * 22.5);
  const description =
    lang === "pt"
      ? `Vento de ${degToCompass(windDirection)}, ${Math.round(windSpeed ?? 0)} km/h. Ondulação de ${degToCompass(
          swellDirection,
        )}.`
      : `Wind from ${degToCompass(windDirection)}, ${Math.round(windSpeed ?? 0)} km/h. Swell from ${degToCompass(
          swellDirection,
        )}.`;

  return (
    <figure className="flex flex-col items-center">
      <svg
        viewBox="0 0 200 200"
        width={size}
        height={size}
        role="img"
        aria-label={description}
        className="max-w-full"
      >
        <defs>
          <linearGradient id="rcw-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.03" />
          </linearGradient>
          <clipPath id="rcw-clip">
            <circle cx={CENTER} cy={CENTER} r={R} />
          </clipPath>
        </defs>

        <circle cx={CENTER} cy={CENTER} r={R} fill="url(#rcw-sea)" stroke="var(--line)" />

        {/* Land side of the shoreline */}
        <g clipPath="url(#rcw-clip)">
          <polygon
            points={`${shoreA.x},${shoreA.y} ${shoreB.x},${shoreB.y} ${landPoint.x * 2 - shoreB.x},${
              landPoint.y * 2 - shoreB.y
            } ${landPoint.x * 2 - shoreA.x},${landPoint.y * 2 - shoreA.y}`}
            fill="var(--line)"
            opacity="0.45"
          />
          <line
            x1={shoreA.x}
            y1={shoreA.y}
            x2={shoreB.x}
            y2={shoreB.y}
            stroke="var(--line-strong)"
            strokeWidth="2"
          />
        </g>

        {ticks.map((angle) => {
          const outer = polar(angle, R);
          const inner = polar(angle, angle % 90 === 0 ? R - 10 : R - 5);
          return (
            <line
              key={angle}
              x1={outer.x}
              y1={outer.y}
              x2={inner.x}
              y2={inner.y}
              stroke="var(--line-strong)"
              strokeWidth={angle % 90 === 0 ? 1.6 : 0.8}
            />
          );
        })}

        {[
          { label: "N", angle: 0 },
          { label: "E", angle: 90 },
          { label: "S", angle: 180 },
          { label: "W", angle: 270 },
        ].map(({ label, angle }) => {
          const point = polar(angle, R - 20);
          return (
            <text
              key={label}
              x={point.x}
              y={point.y + 4}
              textAnchor="middle"
              fontSize="11"
              fill="var(--muted)"
              className="readout"
            >
              {label}
            </text>
          );
        })}

        {/* Wind vector: drawn from the direction it blows from, towards the centre */}
        {windDirection != null ? (
          <g transform={`rotate(${windDirection} ${CENTER} ${CENTER})`}>
            <line
              x1={CENTER}
              y1={CENTER - R + 14}
              x2={CENTER}
              y2={CENTER - 26}
              stroke={`var(--status-${tone})`}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <polygon
              points={`${CENTER},${CENTER - 16} ${CENTER - 6},${CENTER - 30} ${CENTER + 6},${CENTER - 30}`}
              fill={`var(--status-${tone})`}
            />
          </g>
        ) : null}

        {/* Swell vector */}
        {swellDirection != null ? (
          <g transform={`rotate(${swellDirection} ${CENTER} ${CENTER})`}>
            <line
              x1={CENTER}
              y1={CENTER - R + 20}
              x2={CENTER}
              y2={CENTER - 34}
              stroke="var(--accent)"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
            <circle cx={CENTER} cy={CENTER - 30} r="3.5" fill="var(--accent)" />
          </g>
        ) : null}

        {/* Ocean current runs along the coast rather than towards it */}
        {currentDirection != null ? (
          <g transform={`rotate(${currentDirection + 180} ${CENTER} ${CENTER})`} opacity="0.75">
            <line
              x1={CENTER}
              y1={CENTER + 44}
              x2={CENTER}
              y2={CENTER + 62}
              stroke="var(--muted)"
              strokeWidth="1.5"
            />
            <polygon
              points={`${CENTER},${CENTER + 66} ${CENTER - 4},${CENTER + 58} ${CENTER + 4},${CENTER + 58}`}
              fill="var(--muted)"
            />
          </g>
        ) : null}

        <circle cx={CENTER} cy={CENTER} r="24" fill="var(--surface)" stroke="var(--line)" />
        <text
          x={CENTER}
          y={CENTER - 1}
          textAnchor="middle"
          fontSize="15"
          fontWeight="600"
          fill="var(--text)"
          className="readout"
        >
          {windSpeed == null ? "—" : Math.round(windSpeed)}
        </text>
        <text x={CENTER} y={CENTER + 12} textAnchor="middle" fontSize="8" fill="var(--muted)">
          km/h
        </text>
      </svg>

      <figcaption className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className={`h-2 w-4 rounded-sm bg-status-${tone}`} />
          {lang === "pt" ? "Vento" : "Wind"} {degToCompass(windDirection)}
          {gust != null ? ` · ${Math.round(gust)} km/h` : ""}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-sm border-b-2 border-dashed border-accent" />
          {lang === "pt" ? "Ondulação" : "Swell"} {degToCompass(swellDirection)}
          {swellHeight != null ? ` · ${swellHeight.toFixed(1)} m` : ""}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-sm bg-muted opacity-60" />
          {lang === "pt" ? "Costa da Riviera" : "Riviera shoreline"} {COAST_FACING_DEG}°
        </span>
      </figcaption>
    </figure>
  );
}
