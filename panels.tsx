"use client";

import { useCallback } from "react";
import {
  createPersistedStore,
  notifyPermissionChanged,
  usePersisted,
  useNotificationPermission,
} from "@/lib/browser-stores";
import { Card, Eyebrow, Skeleton, Unavailable } from "@/components/ui";
import { relativeAge } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useLiveData } from "@/lib/use-live-data";
import type { DataSourceStatus } from "@/lib/types";

type StatusPayload = {
  sources: DataSourceStatus[];
  runtime: { node: string; uptimeSeconds: number; generatedAt: string };
};

const STATE_TONE: Record<DataSourceStatus["state"], string> = {
  online: "bg-status-normal",
  degraded: "bg-status-attention",
  offline: "bg-status-severe",
  unknown: "bg-line-strong",
};

export function ApiStatusPanel() {
  const { lang } = useI18n();
  const { data, loading, error } = useLiveData<StatusPayload>("/api/status", 60 * 1000);

  return (
    <Card>
      <Eyebrow>{lang === "pt" ? "Estado das integrações" : "Integration status"}</Eyebrow>
      {loading && !data ? <Skeleton className="mt-3 h-24" /> : null}
      {error && !data ? (
        <div className="mt-3">
          <Unavailable message={lang === "pt" ? "Painel indisponível" : "Panel unavailable"} detail={error} />
        </div>
      ) : null}

      {data ? (
        <ul className="mt-3 divide-y divide-line">
          {data.sources.map((source) => (
            <li key={source.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-xs">
              <span aria-hidden className={`h-2 w-2 rounded-full ${STATE_TONE[source.state]}`} />
              <span className="min-w-0 flex-1 truncate font-medium text-ink">{source.label}</span>
              <span className="readout uppercase text-muted">{source.state}</span>
              <span className="readout text-muted">
                {source.responseTimeMs != null ? `${source.responseTimeMs} ms` : "—"}
              </span>
              <span className="readout text-muted">{relativeAge(source.lastSuccessAt, lang)}</span>
              {source.lastError ? (
                <span className="w-full break-words text-[11px] status-severe">{source.lastError}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {data ? (
        <p className="mt-3 border-t border-line pt-2 text-[11px] text-muted">
          Node {data.runtime.node} · uptime {Math.round(data.runtime.uptimeSeconds / 60)} min ·{" "}
          {lang === "pt"
            ? "Nenhuma credencial é exposta neste painel."
            : "No credentials are exposed in this panel."}
        </p>
      ) : null}
    </Card>
  );
}

export type WatchRule = {
  id: string;
  label: { pt: string; en: string };
  enabled: boolean;
  threshold: number;
  unit: string;
  min: number;
  max: number;
  step: number;
};

const DEFAULT_RULES: WatchRule[] = [
  {
    id: "rain-probability",
    label: { pt: "Probabilidade de chuva acima de", en: "Rain probability above" },
    enabled: true,
    threshold: 70,
    unit: "%",
    min: 10,
    max: 100,
    step: 5,
  },
  {
    id: "rain-amount",
    label: { pt: "Acumulado em 24 h acima de", en: "24 h rainfall above" },
    enabled: false,
    threshold: 30,
    unit: "mm",
    min: 5,
    max: 120,
    step: 5,
  },
  {
    id: "wind-gust",
    label: { pt: "Rajadas acima de", en: "Wind gusts above" },
    enabled: true,
    threshold: 50,
    unit: "km/h",
    min: 20,
    max: 120,
    step: 5,
  },
  {
    id: "wave-height",
    label: { pt: "Altura de onda acima de", en: "Wave height above" },
    enabled: true,
    threshold: 2,
    unit: "m",
    min: 0.5,
    max: 5,
    step: 0.1,
  },
  {
    id: "uv-index",
    label: { pt: "Índice UV acima de", en: "UV index above" },
    enabled: false,
    threshold: 9,
    unit: "",
    min: 3,
    max: 14,
    step: 1,
  },
  {
    id: "official-warning",
    label: { pt: "Qualquer aviso oficial para Bertioga", en: "Any official warning for Bertioga" },
    enabled: true,
    threshold: 1,
    unit: "",
    min: 1,
    max: 1,
    step: 1,
  },
];

export type WatchInputs = {
  rainProbability24h: number | null;
  rain24h: number | null;
  gustMax24h: number | null;
  waveMax24h: number | null;
  uvMax: number | null;
  officialAlerts: number;
};

const watchStore = createPersistedStore<WatchRule[]>("rcw:watchlist", DEFAULT_RULES, (raw) => {
  // Stored rules are user input: only the two mutable fields are trusted, and
  // only when they match a rule this build still knows about.
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return DEFAULT_RULES;
  return DEFAULT_RULES.map((rule) => {
    const match = parsed.find(
      (item): item is { id: string; enabled?: unknown; threshold?: unknown } =>
        typeof item === "object" && item !== null && (item as { id?: unknown }).id === rule.id,
    );
    if (!match) return rule;
    const threshold =
      typeof match.threshold === "number" && Number.isFinite(match.threshold)
        ? Math.min(rule.max, Math.max(rule.min, match.threshold))
        : rule.threshold;
    return {
      ...rule,
      enabled: typeof match.enabled === "boolean" ? match.enabled : rule.enabled,
      threshold,
    };
  });
});

export function useWatchRules() {
  const [rules, setRules] = usePersisted(watchStore, DEFAULT_RULES);

  const update = useCallback(
    (id: string, patch: Partial<WatchRule>) => {
      setRules(rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));
    },
    [rules, setRules],
  );

  return { rules, update };
}

export function evaluateRules(rules: WatchRule[], inputs: WatchInputs) {
  return rules
    .filter((rule) => rule.enabled)
    .map((rule) => {
      const value =
        rule.id === "rain-probability"
          ? inputs.rainProbability24h
          : rule.id === "rain-amount"
            ? inputs.rain24h
            : rule.id === "wind-gust"
              ? inputs.gustMax24h
              : rule.id === "wave-height"
                ? inputs.waveMax24h
                : rule.id === "uv-index"
                  ? inputs.uvMax
                  : inputs.officialAlerts;
      return {
        rule,
        value,
        triggered: value != null && value >= rule.threshold,
      };
    });
}

export function WatchlistPanel({ inputs }: { inputs: WatchInputs }) {
  const { lang, t } = useI18n();
  const { rules, update } = useWatchRules();
  const permission = useNotificationPermission();

  const results = evaluateRules(rules, inputs);
  const triggered = results.filter((result) => result.triggered);

  return (
    <Card>
      <Eyebrow>{t("watchlist")}</Eyebrow>
      <p className="mt-2 text-xs text-muted">
        {lang === "pt"
          ? "As condições são avaliadas no navegador contra a previsão das próximas 24 horas e ficam salvas neste dispositivo."
          : "Conditions are evaluated in the browser against the next 24 hours of forecast and stored on this device."}
      </p>

      <ul className="mt-3 space-y-3">
        {rules.map((rule) => {
          const result = results.find((item) => item.rule.id === rule.id);
          return (
            <li key={rule.id} className="rounded-lg border border-line p-3">
              <div className="flex items-start justify-between gap-3">
                <label className="flex flex-1 items-start gap-2 text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={(event) => update(rule.id, { enabled: event.target.checked })}
                    className="focus-ring mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>
                    {lang === "pt" ? rule.label.pt : rule.label.en}
                    {rule.unit || rule.max > 1 ? (
                      <span className="readout ml-1 font-semibold">
                        {rule.threshold}
                        {rule.unit}
                      </span>
                    ) : null}
                  </span>
                </label>
                {result?.triggered ? (
                  <span className="rounded-full bg-status-elevated px-2 py-0.5 text-[10px] font-semibold text-white">
                    {lang === "pt" ? "ATINGIDO" : "TRIGGERED"}
                  </span>
                ) : null}
              </div>
              {rule.max > 1 ? (
                <input
                  type="range"
                  min={rule.min}
                  max={rule.max}
                  step={rule.step}
                  value={rule.threshold}
                  onChange={(event) => update(rule.id, { threshold: Number(event.target.value) })}
                  disabled={!rule.enabled}
                  aria-label={lang === "pt" ? rule.label.pt : rule.label.en}
                  className="focus-ring mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-2 accent-[var(--accent)] disabled:opacity-40"
                />
              ) : null}
              {result ? (
                <p className="mt-1 text-[11px] text-muted">
                  {lang === "pt" ? "Valor previsto" : "Forecast value"}:{" "}
                  <span className="readout text-ink">
                    {result.value == null ? "—" : `${result.value}${rule.unit}`}
                  </span>
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 border-t border-line pt-3">
        <p className="text-xs text-muted">
          {triggered.length > 0
            ? lang === "pt"
              ? `${triggered.length} condição(ões) atingida(s) na janela de 24 h.`
              : `${triggered.length} condition(s) met within the 24 h window.`
            : lang === "pt"
              ? "Nenhuma condição atingida na janela de 24 h."
              : "No condition met within the 24 h window."}
        </p>
        <button
          type="button"
          disabled={permission === "unsupported"}
          onClick={async () => {
            if (typeof Notification === "undefined") return;
            const result = await Notification.requestPermission();
            notifyPermissionChanged();
            if (result === "granted" && triggered.length > 0) {
              new Notification("Riviera Coast Watch", {
                body:
                  lang === "pt"
                    ? `${triggered.length} condição(ões) da sua lista atingida(s).`
                    : `${triggered.length} watchlist condition(s) met.`,
              });
            }
          }}
          className="focus-ring mt-2 rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-accent disabled:opacity-40"
        >
          {permission === "granted"
            ? lang === "pt"
              ? "Notificações locais ativas"
              : "Local notifications enabled"
            : lang === "pt"
              ? "Ativar notificações neste dispositivo"
              : "Enable notifications on this device"}
        </button>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          {lang === "pt"
            ? "Push em segundo plano ainda não está configurado: falta um servidor VAPID/Web Push. A avaliação de regras e o disparo já estão prontos para receber essa camada."
            : "Background push is not configured yet: it needs a VAPID/Web Push server. Rule evaluation and dispatch are already in place for that layer."}
        </p>
      </div>
    </Card>
  );
}
