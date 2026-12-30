"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/services/api";
import type { SavedAnalysisDetail, SavedAnalysisSummary } from "@/types";

export function useActiveAnalysis() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const paramId = searchParams.get("id");

  const [analyses, setAnalyses] = useState<SavedAnalysisSummary[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [active, setActive] = useState<SavedAnalysisDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const detail = await api.getAnalysis(id);
      setActive(detail);
      setActiveId(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analysis.");
      setActive(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listAnalyses();
      setAnalyses(list);

      if (list.length === 0) {
        setActive(null);
        setActiveId(null);
        setLoading(false);
        return;
      }

      const requested = paramId ? Number(paramId) : NaN;
      const target =
        !Number.isNaN(requested) && list.some((a) => a.id === requested)
          ? requested
          : list[0].id;

      const detail = await api.getAnalysis(target);
      setActive(detail);
      setActiveId(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analyses.");
    } finally {
      setLoading(false);
    }
  }, [paramId]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const selectAnalysis = useCallback(
    (id: number, pathname: string) => {
      router.push(`${pathname}?id=${id}`);
      loadDetail(id);
    },
    [router, loadDetail]
  );

  const reloadActive = useCallback(async () => {
    if (activeId !== null) {
      await loadDetail(activeId);
    }
  }, [activeId, loadDetail]);

  return {
    analyses,
    active,
    activeId,
    setActive,
    loading,
    error,
    setError,
    selectAnalysis,
    reloadActive,
    refreshAll,
  };
}
