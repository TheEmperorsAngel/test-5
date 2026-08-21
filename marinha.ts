import { SOURCE_URLS } from "../config";
import { fetchText } from "../fetcher";
import { navyTextAppliesToBertioga } from "../gazetteer";
import { normalize, toPlainText } from "../sanitize";
import type { AlertSeverity, OfficialAlert } from "../types";

const MONTHS: Record<string, number> = {
  jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5,
  jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11,
};

/** Converts a DDHHMMZ group into an ISO timestamp near the current month. */
function fromDdhhmm(group: string, reference = new Date()): string | null {
  const match = group.match(/^(\d{2})(\d{2})(\d{2})$/);
  if (!match) return null;
  const [, day, hour, minute] = match;
  const candidate = new Date(
    Date.UTC(
      reference.getUTCFullYear(),
      reference.getUTCMonth(),
      Number(day),
      Number(hour),
      Number(minute),
    ),
  );
  const deltaDays = (candidate.getTime() - reference.getTime()) / 86400000;
  if (deltaDays < -20) candidate.setUTCMonth(candidate.getUTCMonth() + 1);
  if (deltaDays > 20) candidate.setUTCMonth(candidate.getUTCMonth() - 1);
  return candidate.toISOString();
}

function parseIssued(text: string): string | null {
  const explicit = text.match(/(\d{1,2})\/([A-Z]{3})\/(\d{4})/i);
  const hour = text.match(/AS\s+(\d{2})(\d{2})Z/i) ?? text.match(/ÀS\s+(\d{2})(\d{2})Z/i);
  if (explicit) {
    const month = MONTHS[normalize(explicit[2])];
    if (month != null) {
      const date = new Date(
        Date.UTC(
          Number(explicit[3]),
          month,
          Number(explicit[1]),
          hour ? Number(hour[1]) : 0,
          hour ? Number(hour[2]) : 0,
        ),
      );
      return Number.isNaN(date.getTime()) ? null : date.toISOString();
    }
  }
  return null;
}

function classify(text: string): { type: string; severity: AlertSeverity } {
  const flat = normalize(text);
  if (flat.includes("ciclone")) return { type: "Ciclone / Aviso especial", severity: "extreme" };
  if (flat.includes("vento muito forte")) return { type: "Vento muito forte", severity: "severe" };
  if (flat.includes("mar grosso")) return { type: "Mar grosso", severity: "severe" };
  if (flat.includes("ressaca")) return { type: "Ressaca", severity: "severe" };
  if (flat.includes("vento forte")) return { type: "Vento forte", severity: "moderate" };
  if (flat.includes("visibilidade")) return { type: "Baixa visibilidade", severity: "moderate" };
  return { type: "Aviso de mau tempo", severity: "moderate" };
}

function severityFromWaves(text: string, base: AlertSeverity): AlertSeverity {
  const waves = text.match(/(\d+[.,]\d+)\s*METROS/i);
  if (!waves) return base;
  const height = Number(waves[1].replace(",", "."));
  if (height >= 4) return "extreme";
  if (height >= 3) return "severe";
  return base;
}

export type NavyBundle = {
  alerts: OfficialAlert[];
  rawCount: number;
  fetchedAt: string;
};

/**
 * Reads the public "Avisos de Mau Tempo" page from the Centro de Hidrografia
 * da Marinha. The page is plain text inside HTML; only text nodes are used.
 */
export async function fetchNavyWarnings(): Promise<NavyBundle> {
  const html = await fetchText(SOURCE_URLS.chmAvisos, {
    sourceId: "marinha-chm-avisos",
    sourceLabel: "Marinha do Brasil — CHM / Avisos de Mau Tempo",
    sourceUrl: SOURCE_URLS.chmAvisos,
    accept: "text/html,application/xhtml+xml",
    timeoutMs: 15000,
    browserLike: true,
    retries: 1,
  });

  const text = toPlainText(html, 60000).toUpperCase();
  const chunks = text
    .split(/(?=AVISO\s+N[R°º]?\s*\d+)/g)
    .map((chunk) => chunk.trim())
    .filter((chunk) => /^AVISO\s+N[R°º]?\s*\d+/.test(chunk))
    .map((chunk) => chunk.slice(0, 900));

  const now = new Date();
  const alerts: OfficialAlert[] = chunks.map((chunk, index) => {
    const number = chunk.match(/AVISO\s+N[R°º]?\s*(\d+\/?\d*)/)?.[1] ?? String(index + 1);
    const { type, severity } = classify(chunk);
    const start = chunk.match(/A\s+PARTIR\s+DE\s+(\d{6})Z/)?.[1];
    const end = chunk.match(/V[ÁA]LIDO\s+AT[ÉE]\s+(\d{6})Z/)?.[1];
    const locality = navyTextAppliesToBertioga(chunk);
    return {
      id: `marinha-${number}`,
      authority: "marinha" as const,
      authorityLabel: "Marinha do Brasil — CHM / SMM",
      tier: 2,
      type,
      title: `Aviso NR ${number} — ${type}`,
      description: chunk,
      severity: severityFromWaves(chunk, severity),
      startsAt: start ? fromDdhhmm(start, now) : null,
      endsAt: end ? fromDdhhmm(end, now) : null,
      issuedAt: parseIssued(chunk),
      areas: [chunk.match(/ENTRE\s+[^.]+/)?.[0] ?? "METAREA V"],
      appliesLocally: locality.applies,
      localityReason: locality.reason,
      recommendedAction:
        "Consulte a Capitania dos Portos antes de qualquer atividade náutica e evite o mar durante a vigência do aviso.",
      link: SOURCE_URLS.chmAvisos,
      geometry: null,
    };
  });

  return { alerts, rawCount: chunks.length, fetchedAt: new Date().toISOString() };
}

export type MeteoromarinhaBulletin = {
  horizon: "24h" | "48h";
  sector: string;
  text: string;
  link: string;
  fetchedAt: string;
};

/** Extracts the ÁREA CHARLIE paragraph (coastal sector containing Bertioga). */
export async function fetchMeteoromarinha(
  horizon: "24h" | "48h" = "24h",
): Promise<MeteoromarinhaBulletin> {
  const url =
    horizon === "24h" ? SOURCE_URLS.chmMeteoromarinha24 : SOURCE_URLS.chmMeteoromarinha48;
  const html = await fetchText(url, {
    sourceId: `marinha-meteoromarinha-${horizon}`,
    sourceLabel: `Marinha do Brasil — Meteoromarinha ${horizon}`,
    sourceUrl: url,
    accept: "text/html,application/xhtml+xml",
    timeoutMs: 15000,
    browserLike: true,
  });
  const text = toPlainText(html, 40000).toUpperCase();
  const match = text.match(/[ÁA]REA\s+CHARLIE[\s\S]{0,700}?(?=[ÁA]REA\s+[A-Z]{4,}|$)/);
  return {
    horizon,
    sector: "CHARLIE",
    text: match ? match[0].trim() : "",
    link: url,
    fetchedAt: new Date().toISOString(),
  };
}
