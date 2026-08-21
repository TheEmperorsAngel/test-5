import type { Envelope, Freshness, Provenance } from "./types";

export function freshnessFrom(
  storedAt: number,
  thresholds: { aging: number; stale: number },
  failed = false,
): Freshness {
  if (failed) return "unavailable";
  const ageSeconds = (Date.now() - storedAt) / 1000;
  if (ageSeconds > thresholds.stale) return "stale";
  if (ageSeconds > thresholds.aging) return "aging";
  return "fresh";
}

export function envelope<T>(
  data: T | null,
  provenance: Provenance,
  freshness: Freshness,
): Envelope<T> {
  return { ok: data !== null, data, provenance, freshness };
}

export function failedEnvelope<T>(
  source: string,
  sourceUrl: string,
  error: unknown,
  dataClass: Provenance["dataClass"] = "forecast",
): Envelope<T> {
  return {
    ok: false,
    data: null,
    freshness: "unavailable",
    provenance: {
      dataClass,
      source,
      sourceUrl,
      retrievedAt: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error),
    },
  };
}
