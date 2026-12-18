"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SortState } from "./use-sort";

export function useAdminRecords<T, S>(
  table: "payments" | "flights", page: number, pageSize: number, search: string,
  status: string, sort: SortState, setPage: (page: number) => void,
) {
  const [rows, setRows] = useState<T[]>([]);
  const [summary, setSummary] = useState<S | null>(null);
  const summaryCache = useRef<S | null>(null);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const fetchData = useCallback(() => {
    summaryCache.current = null;
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    // Debounce searches and abort old requests so slower responses cannot replace newer results.
    const load = async () => {
      setError(null);
      const read = async (url: string) => {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error ?? `Unable to load ${table} (HTTP ${response.status})`);
        return json;
      };
      try {
        const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), search, status, sort: sort.key, direction: sort.dir });
        const [result, stats] = await Promise.all([
          read(`/api/v1/${table}?${params.toString()}`),
          summaryCache.current ? Promise.resolve({ data: summaryCache.current }) : read(`/api/v1/${table}/summary`),
        ]);
        if (controller.signal.aborted) return;
        summaryCache.current = stats.data;
        setSummary(stats.data);
        const lastPage = Math.max(1, result.totalPages);
        if (page > lastPage) { setPage(lastPage); return; }
        setRows(result.data);
        setTotalItems(result.total);
        setHasLoaded(true);
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : `Unable to load ${table}`);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    const timer = setTimeout(() => { void load(); }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [table, page, pageSize, search, status, sort.key, sort.dir, setPage, revision]);

  return { rows, setRows, summary, totalItems, totalPages: Math.max(1, Math.ceil(totalItems / pageSize)), loading, hasLoaded, error, fetchData };
}
