"use client";

import { useSyncExternalStore } from "react";

/**
 * Small external stores for the three browser-owned pieces of state this app
 * needs: the wall clock, the colour scheme and persisted user settings.
 *
 * They are modelled with `useSyncExternalStore` rather than `useState` +
 * `useEffect` because that is what they are — values that live outside React
 * and change on their own. It also keeps server rendering honest: the server
 * snapshot is a documented neutral value instead of a guess about the browser.
 */

// --- clock -----------------------------------------------------------------

const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;
/** Quantised so repeated `getSnapshot()` calls in one render are identical. */
const TICK_MS = 30_000;

function subscribeClock(onChange: () => void) {
  clockListeners.add(onChange);
  if (!clockTimer) {
    clockTimer = setInterval(() => {
      for (const listener of clockListeners) listener();
    }, TICK_MS);
  }
  return () => {
    clockListeners.delete(onChange);
    if (clockListeners.size === 0 && clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
  };
}

/** Current time, rounded down to the tick. Returns 0 during server render. */
export function useNowMs(): number {
  return useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / TICK_MS) * TICK_MS,
    () => 0,
  );
}

// --- colour scheme ---------------------------------------------------------

const themeListeners = new Set<() => void>();
let darkSnapshot: boolean | null = null;

function readDark(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function subscribeTheme(onChange: () => void) {
  themeListeners.add(onChange);
  return () => themeListeners.delete(onChange);
}

export function useDarkMode(): boolean {
  return useSyncExternalStore(
    subscribeTheme,
    () => {
      if (darkSnapshot === null) darkSnapshot = readDark();
      return darkSnapshot;
    },
    () => false,
  );
}

export function toggleDarkMode() {
  const next = !readDark();
  document.documentElement.classList.toggle("dark", next);
  document.documentElement.style.colorScheme = next ? "dark" : "light";
  try {
    window.localStorage.setItem("rcw:theme", next ? "dark" : "light");
  } catch {
    /* storage can be blocked; the class change still applies for this session */
  }
  darkSnapshot = next;
  for (const listener of themeListeners) listener();
}

// --- persisted settings ----------------------------------------------------

type Store<T> = {
  read: () => T;
  write: (value: T) => void;
  subscribe: (onChange: () => void) => () => void;
};

const stores = new Map<string, Store<unknown>>();

/**
 * Creates (once per key) a localStorage-backed store. `parse` must return the
 * fallback for anything it does not recognise — nothing from storage is
 * trusted blindly.
 */
export function createPersistedStore<T>(
  key: string,
  fallback: T,
  parse: (raw: string) => T,
  serialise: (value: T) => string = JSON.stringify,
): Store<T> {
  const existing = stores.get(key) as Store<T> | undefined;
  if (existing) return existing;

  const listeners = new Set<() => void>();
  let snapshot: T | null = null;

  const store: Store<T> = {
    read: () => {
      if (snapshot === null) {
        try {
          const raw = typeof window === "undefined" ? null : window.localStorage.getItem(key);
          snapshot = raw ? parse(raw) : fallback;
        } catch {
          snapshot = fallback;
        }
      }
      return snapshot;
    },
    write: (value: T) => {
      snapshot = value;
      try {
        window.localStorage.setItem(key, serialise(value));
      } catch {
        /* ignore quota / privacy mode */
      }
      for (const listener of listeners) listener();
    },
    subscribe: (onChange: () => void) => {
      listeners.add(onChange);
      const onStorage = (event: StorageEvent) => {
        if (event.key !== key) return;
        snapshot = null;
        onChange();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(onChange);
        window.removeEventListener("storage", onStorage);
      };
    },
  };

  stores.set(key, store as Store<unknown>);
  return store;
}

export function usePersisted<T>(store: Store<T>, serverValue: T): [T, (value: T) => void] {
  const value = useSyncExternalStore(store.subscribe, store.read, () => serverValue);
  return [value, store.write];
}

// --- notification permission ----------------------------------------------

const permissionListeners = new Set<() => void>();

export type PermissionState = NotificationPermission | "unsupported";

function subscribePermission(onChange: () => void) {
  permissionListeners.add(onChange);
  return () => permissionListeners.delete(onChange);
}

function readPermission(): PermissionState {
  if (typeof window === "undefined" || typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

export function useNotificationPermission(): PermissionState {
  return useSyncExternalStore(subscribePermission, readPermission, () => "default");
}

export function notifyPermissionChanged() {
  for (const listener of permissionListeners) listener();
}
