"use client";

import { useCallback, useEffect, useState } from "react";
import type { SortState } from "./use-sort";

type AdminListTable = "aircraft" | "pilot-logbook";

export function usePaginatedAdminList<T>(
  table: AdminListTable,
  page: number,
  pageSize: number,
  search: string,
  sort: SortState,
  setPage: (page: number) => void,
) {
  const [rows, setRows] = useState<T[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const fetchData = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const load = async () => {
      setError(null);
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        search,
        sort: sort.key,
        direction: sort.dir,
      });
      try {
        const response = await fetch(`/api/v1/${table}?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? `Unable to load ${table}`);
        if (controller.signal.aborted) return;

        const lastPage = Math.max(1, result.totalPages ?? 1);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setRows(result.data ?? []);
        setTotalItems(result.total ?? 0);
        setHasLoaded(true);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : `Unable to load ${table}`);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    const timer = setTimeout(() => void load(), search ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [table, page, pageSize, search, sort.key, sort.dir, setPage, revision]);

  return {
    rows,
    setRows,
    totalItems,
    totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
    loading,
    hasLoaded,
    error,
    fetchData,
  };
}
