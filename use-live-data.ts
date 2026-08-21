"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type LiveState<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
  lastFetchedAt: string | null;
  refresh: () => void;
};

/**
 * Polls an internal API route. Pauses while the tab is hidden so the app does
 * not hammer upstream providers, and keeps the previous payload on failure.
 */
export function useLiveData<T>(url: string, intervalMs: number): LiveState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = (await response.json()) as T;
      setData(payload);
      setError(null);
      setLastFetchedAt(new Date().toISOString());
    } catch (cause) {
      if ((cause as Error).name === "AbortError") return;
      setError(cause instanceof Error ? cause.message : "unknown error");
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    // The first load is scheduled rather than called inline: state changes are
    // always driven by an external event (a timer or a visibility change),
    // never synchronously from the effect body.
    const kickoff = setTimeout(() => void load(), 0);

    const start = () => {
      if (timer) return;
      timer = setInterval(() => {
        if (document.visibilityState === "visible") void load();
      }, intervalMs);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void load();
        start();
      } else {
        stop();
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(kickoff);
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      controllerRef.current?.abort();
    };
  }, [load, intervalMs]);

  return { data, error, loading, lastFetchedAt, refresh: () => void load() };
}
