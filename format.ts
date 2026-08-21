import { TIMEZONE } from "./config";

export type Lang = "pt" | "en";

const LOCALE: Record<Lang, string> = { pt: "pt-BR", en: "en-GB" };

export function formatTime(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALE[lang], {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIMEZONE,
  }).format(date);
}

export function formatDateTime(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIMEZONE,
  }).format(date);
}

export function formatLongDate(iso: string | Date, lang: Lang): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALE[lang], {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TIMEZONE,
  }).format(date);
}

export function formatWeekday(iso: string, lang: Lang, long = false): string {
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALE[lang], {
    weekday: long ? "long" : "short",
    timeZone: TIMEZONE,
  }).format(date);
}

export function formatDayMonth(iso: string, lang: Lang): string {
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: "2-digit",
    month: "2-digit",
    timeZone: TIMEZONE,
  }).format(date);
}

export function relativeAge(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return lang === "pt" ? "sem registro" : "no record";
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return "—";
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return lang === "pt" ? "agora" : "just now";
  if (minutes < 60) return lang === "pt" ? `há ${minutes} min` : `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return lang === "pt" ? `há ${hours} h` : `${hours} h ago`;
  const days = Math.round(hours / 24);
  return lang === "pt" ? `há ${days} d` : `${days} d ago`;
}

export function numberOrDash(
  value: number | null | undefined,
  digits = 0,
  suffix = "",
): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${value.toFixed(digits)}${suffix}`;
}

export function hourLabel(iso: string, lang: Lang): string {
  return formatTime(iso, lang);
}

export function localHourOfDay(iso: string): number {
  return Number(iso.slice(11, 13));
}

/**
 * Open-Meteo returns naive local timestamps ("2026-08-20T23:00") when a
 * timezone is requested. Parsing those with `new Date()` yields the browser's
 * or the server's local zone — on a UTC server that shifted every comparison
 * against `Date.now()` by three hours, which is why the map once labelled a
 * three-hour-old model slice as "now".
 *
 * This converts a naive local timestamp into an absolute instant using the
 * offset the API reports alongside the series.
 */
export function toInstant(
  naive: string | null | undefined,
  utcOffsetSeconds: number,
): string | null {
  if (!naive) return null;
  // Already absolute (has Z or ±hh:mm): trust it.
  if (/(?:Z|[+-]\d{2}:\d{2})$/.test(naive)) {
    const parsed = Date.parse(naive);
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }
  // Date-only values stay as they are: they name a day, not an instant.
  if (/^\d{4}-\d{2}-\d{2}$/.test(naive)) return naive;
  const withSeconds = naive.length === 16 ? `${naive}:00` : naive;
  const asUtc = Date.parse(`${withSeconds}Z`);
  if (Number.isNaN(asUtc)) return null;
  return new Date(asUtc - utcOffsetSeconds * 1000).toISOString();
}
