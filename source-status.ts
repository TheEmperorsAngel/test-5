import type { DataSourceStatus } from "./types";

const registry = new Map<string, DataSourceStatus>();

export function registerSource(id: string, label: string, url: string) {
  if (!registry.has(id)) {
    registry.set(id, {
      id,
      label,
      url,
      state: "unknown",
      lastSuccessAt: null,
      lastAttemptAt: null,
      responseTimeMs: null,
      lastError: null,
      successCount: 0,
      errorCount: 0,
    });
  }
  return registry.get(id)!;
}

export function recordSuccess(id: string, responseTimeMs: number) {
  const entry = registry.get(id);
  if (!entry) return;
  entry.state = "online";
  entry.lastAttemptAt = new Date().toISOString();
  entry.lastSuccessAt = entry.lastAttemptAt;
  entry.responseTimeMs = responseTimeMs;
  entry.successCount += 1;
}

export function recordFailure(id: string, message: string, responseTimeMs: number) {
  const entry = registry.get(id);
  if (!entry) return;
  entry.lastAttemptAt = new Date().toISOString();
  entry.responseTimeMs = responseTimeMs;
  // Redact anything that looks like a credential before it reaches the UI.
  entry.lastError = message.replace(/([?&](key|token|apikey)=)[^&\s]+/gi, "$1***").slice(0, 300);
  entry.errorCount += 1;
  entry.state = entry.lastSuccessAt ? "degraded" : "offline";
}

export function getStatuses(): DataSourceStatus[] {
  return [...registry.values()].sort((a, b) => a.label.localeCompare(b.label));
}
