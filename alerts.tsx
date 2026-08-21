"use client";

import { useState } from "react";
import { formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { AlertSeverity, OfficialAlert } from "@/lib/types";

const SEVERITY_TONE: Record<AlertSeverity, "normal" | "attention" | "elevated" | "severe"> = {
  minor: "attention",
  moderate: "attention",
  severe: "elevated",
  extreme: "severe",
  unknown: "attention",
};

const SEVERITY_LABEL: Record<AlertSeverity, { pt: string; en: string }> = {
  minor: { pt: "Baixa", en: "Minor" },
  moderate: { pt: "Moderada", en: "Moderate" },
  severe: { pt: "Alta", en: "Severe" },
  extreme: { pt: "Extrema", en: "Extreme" },
  unknown: { pt: "Não informada", en: "Unknown" },
};

export function AlertCard({ alert }: { alert: OfficialAlert }) {
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const tone = SEVERITY_TONE[alert.severity];

  return (
    <article className={`card border-l-4 p-4`} style={{ borderLeftColor: `var(--status-${tone})` }}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="eyebrow">{alert.authorityLabel}</p>
          <h3 className="mt-1 text-base font-semibold text-ink">{alert.title}</h3>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold text-white bg-status-${tone}`}
        >
          {SEVERITY_LABEL[alert.severity][lang]}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted sm:grid-cols-4">
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Início" : "Starts"}</dt>
          <dd className="readout text-ink">{formatDateTime(alert.startsAt, lang)}</dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Fim" : "Ends"}</dt>
          <dd className="readout text-ink">{formatDateTime(alert.endsAt, lang)}</dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Emitido" : "Issued"}</dt>
          <dd className="readout text-ink">{formatDateTime(alert.issuedAt, lang)}</dd>
        </div>
        <div>
          <dt className="eyebrow">{lang === "pt" ? "Prioridade" : "Priority"}</dt>
          <dd className="readout text-ink">#{alert.tier}</dd>
        </div>
      </dl>

      <p className="mt-3 text-xs text-muted">
        <span className="eyebrow mr-1">{lang === "pt" ? "Abrangência" : "Coverage"}</span>
        {alert.localityReason}
      </p>

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="focus-ring mt-3 text-xs font-semibold text-accent underline decoration-dotted underline-offset-4"
      >
        {open
          ? lang === "pt"
            ? "Ocultar texto oficial"
            : "Hide official text"
          : lang === "pt"
            ? "Ver texto oficial"
            : "Show official text"}
      </button>

      {open ? (
        <div className="mt-2 space-y-2">
          <p className="readout whitespace-pre-wrap rounded-lg bg-surface-2 p-3 text-[11px] leading-relaxed text-ink">
            {alert.description || (lang === "pt" ? "Sem descrição." : "No description.")}
          </p>
          {alert.recommendedAction ? (
            <p className="text-xs text-muted">
              <span className="eyebrow mr-1">{lang === "pt" ? "Recomendação" : "Action"}</span>
              {alert.recommendedAction}
            </p>
          ) : null}
          <a
            className="focus-ring inline-block text-xs text-accent underline underline-offset-4"
            href={alert.link}
            target="_blank"
            rel="noreferrer noopener"
          >
            {t("source")} →
          </a>
        </div>
      ) : null}
    </article>
  );
}

export function AlertStack({
  local,
  other,
}: {
  local: OfficialAlert[];
  other: OfficialAlert[];
}) {
  const { lang, t } = useI18n();
  const [showOther, setShowOther] = useState(false);

  return (
    <section aria-labelledby="alerts-heading" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="alerts-heading" className="text-lg font-semibold text-ink">
          {t("officialWarnings")}
        </h2>
        <span className="text-xs text-muted">
          {local.length} {lang === "pt" ? "para Bertioga" : "for Bertioga"}
        </span>
      </div>

      {local.length === 0 ? (
        <p className="card-quiet p-4 text-sm text-muted">
          <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-full bg-status-normal" />
          {t("noWarnings")}
        </p>
      ) : (
        <div className="space-y-3">
          {local.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))}
        </div>
      )}

      {other.length > 0 ? (
        <div>
          <button
            type="button"
            onClick={() => setShowOther((value) => !value)}
            aria-expanded={showOther}
            className="focus-ring text-xs font-semibold text-muted underline decoration-dotted underline-offset-4 hover:text-accent"
          >
            {t("otherWarnings")} ({other.length})
          </button>
          {showOther ? (
            <ul className="mt-2 space-y-2">
              {other.map((alert) => (
                <li key={alert.id} className="card-quiet p-3 text-xs">
                  <p className="font-semibold text-ink">{alert.title}</p>
                  <p className="mt-1 text-muted">{alert.localityReason}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function Disclaimer({ prominent }: { prominent: boolean }) {
  const { t } = useI18n();
  return (
    <aside
      className={
        prominent
          ? "rounded-xl border-l-4 border-status-severe bg-surface p-4 text-sm text-ink"
          : "rounded-xl border border-line bg-surface-2 p-3 text-xs text-muted"
      }
      style={prominent ? { borderLeftColor: "var(--status-severe)" } : undefined}
    >
      {t("disclaimer")}
    </aside>
  );
}
