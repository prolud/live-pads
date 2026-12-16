"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_PREFIX = "live-pads:";

const values = new Map<string, string | null>();
const listeners = new Set<() => void>();

/**
 * State that is saved on the device and restored the next time the app opens.
 * The default value is used while prerendering and when nothing was saved yet. If the browser
 * blocks storage, the value still works for the current session.
 * @param key Name the value is saved under.
 * @param defaultValue Value used when nothing was saved yet.
 */
export function usePersistentState<T>(key: string, defaultValue: T) {
  const storageKey = STORAGE_PREFIX + key;
  const raw = useSyncExternalStore(subscribe, () => getStoredValue(storageKey), () => null);
  const value = raw === null ? defaultValue : (JSON.parse(raw) as T);
  const setValue = useCallback((next: T) => setStoredValue(storageKey, JSON.stringify(next)), [storageKey]);
  return [value, setValue] as const;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getStoredValue(key: string): string | null {
  if (!values.has(key)) values.set(key, readStorage(key));
  return values.get(key) ?? null;
}

function setStoredValue(key: string, value: string) {
  values.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    console.warn(`Could not save setting "${key}".`);
  }
  listeners.forEach((listener) => listener());
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
