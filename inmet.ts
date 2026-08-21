import { BERTIOGA_IBGE, LOCAL_KEYWORDS, SOURCE_URLS } from "../config";
import { loadRss } from "../feeds";
import { fetchJson } from "../fetcher";
import { pointInPolygon } from "../gazetteer";
import { normalize, toPlainText } from "../sanitize";
import type { AlertSeverity, OfficialAlert } from "../types";

const BERTIOGA_POINT: [number, number] = [-46.0, -23.85];

function severityFrom(text: string): AlertSeverity {
  const flat = normalize(text);
  if (flat.includes("grande perigo") || flat.includes("extreme")) return "extreme";
  if (flat.includes("perigo") && !flat.includes("potencial")) return "severe";
  if (flat.includes("severe")) return "severe";
  if (flat.includes("perigo potencial") || flat.includes("moderate")) return "moderate";
  if (flat.includes("minor")) return "minor";
  return "unknown";
}

function matchesLocality(text: string): { applies: boolean; reason: string } {
  const flat = normalize(text);
  if (flat.includes(BERTIOGA_IBGE)) {
    return { applies: true, reason: "Bertioga listada no aviso (código IBGE)" };
  }
  for (const keyword of LOCAL_KEYWORDS) {
    if (flat.includes(normalize(keyword))) {
      return { applies: true, reason: `Área citada no aviso: ${keyword}` };
    }
  }
  return { applies: false, reason: "Aviso não cita Bertioga, Baixada Santista ou litoral paulista" };
}

type InmetAtivos = Record<string, unknown>;

type AvisoLike = {
  id?: unknown;
  descricao?: unknown;
  severidade?: unknown;
  inicio?: unknown;
  fim?: unknown;
  data_inicio?: unknown;
  data_fim?: unknown;
  poligono?: unknown;
  municipios?: unknown;
  estados?: unknown;
  aviso_cor?: unknown;
  riscos?: unknown;
  instrucoes?: unknown;
  link?: unknown;
};

function parsePolygon(value: unknown): GeoJSON.Polygon | null {
  if (typeof value !== "string" || value.trim().length === 0) return null;
  const pairs = value
    .trim()
    .split(/\s+/)
    .map((token) => token.split(","))
    .filter((parts) => parts.length === 2)
    .map(([a, b]) => [Number(a), Number(b)] as [number, number])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  if (pairs.length < 3) return null;
  // INMET publishes "lat,lon" pairs; GeoJSON needs [lon, lat].
  const ring = pairs.map(([lat, lon]) => [lon, lat] as [number, number]);
  ring.push(ring[0]);
  return { type: "Polygon", coordinates: [ring] };
}

function collectAvisos(payload: unknown): AvisoLike[] {
  if (Array.isArray(payload)) return payload as AvisoLike[];
  if (payload && typeof payload === "object") {
    const record = payload as InmetAtivos;
    const found: AvisoLike[] = [];
    for (const value of Object.values(record)) {
      if (Array.isArray(value)) found.push(...(value as AvisoLike[]));
    }
    return found;
  }
  return [];
}

function toIso(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const brazilian = value.match(/^(\d{2})\/(\d{2})\/(\d{4})\s*(\d{2}):(\d{2})/);
  if (brazilian) {
    const [, day, month, year, hour, minute] = brazilian;
    return new Date(`${year}-${month}-${day}T${hour}:${minute}:00-03:00`).toISOString();
  }
  const parsed = new Date(value.includes("T") ? value : value.replace(" ", "T"));
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/** Structured endpoint first; RSS as fallback. Both are official INMET feeds. */
export async function fetchInmetAlerts(): Promise<OfficialAlert[]> {
  try {
    const payload = await fetchJson<unknown>(SOURCE_URLS.inmetAvisosAtivos, {
      sourceId: "inmet-avisos",
      sourceLabel: "INMET — Avisos meteorológicos",
      sourceUrl: SOURCE_URLS.inmetSite,
      timeoutMs: 12000,
    });
    const avisos = collectAvisos(payload);
    if (avisos.length > 0) {
      return avisos.map((aviso, index) => {
        const description = toPlainText(String(aviso.descricao ?? ""), 900);
        const areasText = [
          Array.isArray(aviso.municipios) ? aviso.municipios.join(" ") : String(aviso.municipios ?? ""),
          Array.isArray(aviso.estados) ? aviso.estados.join(" ") : String(aviso.estados ?? ""),
        ].join(" ");
        const geometry = parsePolygon(aviso.poligono);
        const byPolygon =
          geometry != null &&
          pointInPolygon(
            BERTIOGA_POINT,
            geometry.coordinates as Array<Array<[number, number]>>,
          );
        const byText = matchesLocality(`${description} ${areasText}`);
        return {
          id: `inmet-${String(aviso.id ?? index)}`,
          authority: "inmet" as const,
          authorityLabel: "INMET — Instituto Nacional de Meteorologia",
          tier: 3,
          type: toPlainText(String(aviso.descricao ?? "Aviso meteorológico"), 80),
          title: toPlainText(String(aviso.descricao ?? "Aviso meteorológico"), 120),
          description,
          severity: severityFrom(`${String(aviso.severidade ?? "")} ${String(aviso.aviso_cor ?? "")} ${description}`),
          startsAt: toIso(aviso.inicio ?? aviso.data_inicio),
          endsAt: toIso(aviso.fim ?? aviso.data_fim),
          issuedAt: toIso(aviso.inicio ?? aviso.data_inicio),
          areas: areasText ? [toPlainText(areasText, 300)] : [],
          appliesLocally: byPolygon || byText.applies,
          localityReason: byPolygon
            ? "Polígono oficial do aviso contém Bertioga"
            : byText.reason,
          recommendedAction: toPlainText(String(aviso.instrucoes ?? ""), 400) || undefined,
          link: SOURCE_URLS.inmetSite,
          geometry,
        };
      });
    }
  } catch {
    /* fall back to the RSS feed */
  }

  const entries = await loadRss(
    SOURCE_URLS.inmetAvisosRss,
    "inmet-avisos-rss",
    "INMET — Avisos (RSS)",
    SOURCE_URLS.inmetSite,
  );

  return entries.map((entry, index) => {
    const haystack = `${entry.title} ${entry.summary}`;
    const locality = matchesLocality(haystack);
    return {
      id: `inmet-rss-${index}-${entry.link}`,
      authority: "inmet" as const,
      authorityLabel: "INMET — Instituto Nacional de Meteorologia",
      tier: 3,
      type: entry.title.split(".")[0] ?? "Aviso meteorológico",
      title: entry.title,
      description: entry.summary,
      severity: severityFrom(haystack),
      startsAt: entry.publishedAt,
      endsAt: null,
      issuedAt: entry.publishedAt,
      areas: [],
      appliesLocally: locality.applies,
      localityReason: locality.reason,
      link: entry.link,
      geometry: null,
    };
  });
}
