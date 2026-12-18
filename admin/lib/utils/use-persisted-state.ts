"use client";

import { useState, useEffect, useCallback } from "react";

const STORAGE_VERSION = 1;

type PersistedEnvelope<T> = { v: number; data: T } | T;

function isEnvelope<T>(value: unknown): value is { v: number; data: T } {
  return typeof value === "object" && value !== null && "v" in value && "data" in value;
}

export function usePersistedState<T>(key: string, initial: T): [T, (value: T | ((prev: T) => T)) => void] {
  const versionedKey = `${key}:v${STORAGE_VERSION}`;

  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try {
      const stored = localStorage.getItem(versionedKey) ?? localStorage.getItem(key);
      if (!stored) return initial;
      const parsed = JSON.parse(stored) as PersistedEnvelope<T>;
      const data = isEnvelope<T>(parsed) ? parsed.data : parsed;
      // Basic type guard: if initial is object, ensure parsed is object; otherwise trust
      if (data === null || data === undefined) return initial;
      return data as T;
    } catch {
      try {
        localStorage.removeItem(versionedKey);
        localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
      return initial;
    }
  });

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if ((e.key === versionedKey || e.key === key) && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as PersistedEnvelope<T>;
          const data: T = isEnvelope<T>(parsed) ? parsed.data : parsed as unknown as T;
          setState(data);
        } catch {
          /* ignore corrupt cross-tab payload */
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [key, versionedKey]);

  useEffect(() => {
    try {
      const envelope: { v: number; data: T } = { v: STORAGE_VERSION, data: state };
      localStorage.setItem(versionedKey, JSON.stringify(envelope));
      // Clean legacy unversioned key on success to avoid stale reads
      if (localStorage.getItem(key) !== null) {
        try { localStorage.removeItem(key); } catch { /* ignore */ }
      }
    } catch (e) {
      const err = e as DOMException & { code?: number; name?: string };
      const isQuota = err?.name === "QuotaExceededError" || err?.code === 22 || err?.message?.toLowerCase().includes("quota");
      if (isQuota) {
        console.warn(`[usePersistedState] QuotaExceededError for key "${versionedKey}" — clearing and retrying without persistence`);
        try { localStorage.removeItem(versionedKey); } catch { /* ignore */ }
      } else {
        console.warn(`[usePersistedState] Failed to persist "${versionedKey}"`, e instanceof Error ? e.message : e);
      }
    }
  }, [key, versionedKey, state]);

  const setPersistedState = useCallback((value: T | ((prev: T) => T)) => {
    setState((prev) => (typeof value === "function" ? (value as (prev: T) => T)(prev) : value));
  }, []);

  return [state, setPersistedState];
}
