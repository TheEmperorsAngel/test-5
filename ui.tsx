"use client";

import { useId, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { relativeAge } from "@/lib/format";
import type { DataClass, Freshness, Provenance } from "@/lib/types";

export function Card({
  children,
  className = "",
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "article" | "div";
}) {
  return <Tag className={`card p-4 sm:p-5 ${className}`}>{children}</Tag>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}

export function Readout({
  value,
  unit,
  size = "lg",
}: {
  value: string;
  unit?: string;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const sizes = {
    sm: "text-lg",
    md: "text-2xl",
    lg: "text-4xl",
    xl: "text-5xl sm:text-6xl",
  } as const;
  return (
    <p className={`readout ${sizes[size]} font-semibold text-ink`}>
      {value}
      {unit ? <span className="ml-1 text-[0.45em] font-medium text-muted">{unit}</span> : null}
    </p>
  );
}

const FRESHNESS_STYLE: Record<Freshness, { dot: string; pt: string; en: string }> = {
  fresh: { dot: "bg-status-normal", pt: "atualizado", en: "fresh" },
  aging: { dot: "bg-status-attention", pt: "envelhecendo", en: "aging" },
  stale: { dot: "bg-status-elevated", pt: "desatualizado", en: "stale" },
  unavailable: { dot: "bg-status-severe", pt: "indisponível", en: "unavailable" },
};

export function FreshnessBadge({ freshness }: { freshness: Freshness }) {
  const { lang } = useI18n();
  const style = FRESHNESS_STYLE[freshness];
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
      <span aria-hidden className={`h-2 w-2 rounded-full ${style.dot}`} />
      <span>{lang === "pt" ? style.pt : style.en}</span>
    </span>
  );
}

const CLASS_LABEL: Record<DataClass, { pt: string; en: string }> = {
  observed: { pt: "Observado", en: "Observed" },
  forecast: { pt: "Previsão", en: "Forecast" },
  "official-alert": { pt: "Aviso oficial", en: "Official alert" },
  "model-derived": { pt: "Derivado de modelo", en: "Model-derived" },
  "app-calculated": { pt: "Calculado pelo app", en: "App-calculated" },
};

export function DataClassTag({ dataClass }: { dataClass: DataClass }) {
  const { lang } = useI18n();
  return (
    <span className="rounded border border-line px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-muted">
      {CLASS_LABEL[dataClass][lang]}
    </span>
  );
}

export function ProvenanceLine({
  provenance,
  freshness,
}: {
  provenance: Provenance;
  freshness: Freshness;
}) {
  const { lang, t } = useI18n();
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-[11px] text-muted">
      <DataClassTag dataClass={provenance.dataClass} />
      <span>
        {t("source")}:{" "}
        <a
          className="underline decoration-dotted underline-offset-2 hover:text-accent focus-ring"
          href={provenance.sourceUrl}
          target="_blank"
          rel="noreferrer noopener"
        >
          {provenance.source}
        </a>
      </span>
      <span>
        {t("updated")}: {relativeAge(provenance.retrievedAt, lang)}
      </span>
      {provenance.model ? <span>{provenance.model}</span> : null}
      <FreshnessBadge freshness={freshness} />
      {provenance.stale ? (
        <span className="rounded bg-status-elevated px-1.5 py-0.5 text-[10px] font-semibold text-white">
          {t("staleWarning")}
        </span>
      ) : null}
    </div>
  );
}

/** Accessible disclosure used for every formula/tooltip in the app. */
export function InfoPopover({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        className="focus-ring inline-flex h-5 w-5 items-center justify-center rounded-full border border-line text-[11px] font-semibold text-muted hover:border-accent hover:text-accent"
      >
        ?
      </button>
      {open ? (
        <span
          id={id}
          role="dialog"
          aria-label={title}
          className="absolute right-0 top-7 z-30 block w-72 rounded-xl border border-line bg-surface p-3 text-left text-xs leading-relaxed text-ink shadow-xl"
        >
          <span className="eyebrow mb-1 block">{title}</span>
          {children}
        </span>
      ) : null}
    </span>
  );
}

export function Unavailable({ message, detail }: { message: string; detail?: string | null }) {
  return (
    <div className="rounded-xl border border-dashed border-line-strong bg-surface-2 p-4 text-sm text-muted">
      <p className="font-medium text-ink">{message}</p>
      {detail ? <p className="mt-1 text-xs break-words">{detail}</p> : null}
    </div>
  );
}

export function Skeleton({ className = "h-24" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-xl bg-surface-2 ${className}`}
      style={{ animationDuration: "1.8s" }}
    />
  );
}

export function ScoreRing({
  score,
  level,
  tone,
}: {
  score: number | null;
  level: string;
  tone: "normal" | "attention" | "elevated" | "severe";
}) {
  const value = score ?? 0;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - value / 100);
  const stroke = `var(--status-${tone})`;
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0" role="img" aria-label={`${score ?? "—"} / 100 — ${level}`}>
        <circle cx="40" cy="40" r={radius} fill="none" stroke="var(--line)" strokeWidth="6" />
        {score != null ? (
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform="rotate(-90 40 40)"
          />
        ) : null}
        <text
          x="40"
          y="45"
          textAnchor="middle"
          className="readout"
          fontSize="20"
          fontWeight="600"
          fill="var(--text)"
        >
          {score ?? "—"}
        </text>
      </svg>
      <div>
        <p className="text-sm font-semibold text-ink">{level}</p>
        <p className="text-xs text-muted">/ 100</p>
      </div>
    </div>
  );
}
