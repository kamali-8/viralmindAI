"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  History,
  Search,
  Trash2,
  ArrowRight,
  Clock,
  Pencil,
  Check,
  X,
  FilePlus2,
} from "lucide-react";
import { api } from "@/services/api";
import {
  PLATFORMS,
  formatRelativeDate,
  scoreColorClasses,
} from "@/services/constants";
import type { SavedAnalysisSummary } from "@/types";
import {
  ErrorBanner,
  LoadingState,
  SuccessBanner,
} from "@/components/Feedback";

export default function HistoryPage() {
  const [items, setItems] = useState<SavedAnalysisSummary[]>([]);
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listAnalyses(search, platformFilter);
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load script history.");
    } finally {
      setLoading(false);
    }
  }, [search, platformFilter]);

  useEffect(() => {
    const timer = window.setTimeout(loadHistory, 180);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  const handleDelete = async (item: SavedAnalysisSummary) => {
    const confirmed = window.confirm(
      `Delete "${item.title}" and all its generated hooks, improved drafts, and results?`
    );
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    try {
      await api.deleteAnalysis(item.id);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setNotice(`Deleted "${item.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete script.");
    }
  };

  const handleRenameSave = async (id: number) => {
    if (!editingTitle.trim()) return;
    setError(null);
    setNotice(null);
    try {
      const updated = await api.updateAnalysis(id, { title: editingTitle.trim() });
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, title: updated.title, updated_at: updated.updated_at }
            : item
        )
      );
      setEditingId(null);
      setNotice("Updated script title.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename script.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <History className="h-6 w-6 text-violet-400" />
            Script History
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Search, reopen, rename, or delete previously analyzed scripts stored in SQLite.
          </p>
        </div>
        <Link
          href="/analyze"
          className="vm-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm shrink-0"
        >
          <FilePlus2 className="h-4 w-4" />
          New Analysis
        </Link>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} />}

      {/* Search & Filter */}
      <div className="vm-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, script text, category, or audience..."
            className="vm-input w-full pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          className="vm-input px-3.5 py-2.5 text-sm min-w-[190px]"
          aria-label="Filter by platform"
        >
          <option value="" className="bg-slate-900">
            All Platforms
          </option>
          {PLATFORMS.map((p) => (
            <option key={p} value={p} className="bg-slate-900">
              {p}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState message="Loading saved scripts..." />
      ) : items.length === 0 ? (
        <div className="vm-card p-12 text-center space-y-3">
          <p className="text-sm text-slate-400">
            {search || platformFilter
              ? "No saved scripts match your current search or filter."
              : "No scripts saved yet. Analyze your first script to build your history."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const scoreStyle = scoreColorClasses(item.overall_score);
            const isEditing = editingId === item.id;
            return (
              <div
                key={item.id}
                className="vm-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  {isEditing ? (
                    <div className="flex items-center gap-2 max-w-md">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        className="vm-input flex-1 px-3 py-1.5 text-sm"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameSave(item.id)}
                        className="p-2 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        aria-label="Save title"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                        aria-label="Cancel rename"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 min-w-0">
                      <Link
                        href={`/results?id=${item.id}`}
                        className="text-base font-semibold text-white hover:text-violet-300 truncate"
                      >
                        {item.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditingTitle(item.title);
                        }}
                        className="p-1 text-slate-500 hover:text-slate-200 shrink-0"
                        aria-label="Rename script"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                    <span>{item.platform}</span>
                    <span>•</span>
                    <span>{item.category}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3 w-3" />
                      {item.estimated_duration} ({item.word_count} words)
                    </span>
                    <span>•</span>
                    <span>{formatRelativeDate(item.created_at)}</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {item.has_hooks && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
                        Hooks saved
                      </span>
                    )}
                    {item.has_improved_script && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                        Improved draft saved
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-bold tabular-nums ${scoreStyle.badge}`}
                  >
                    {item.overall_score}/100
                  </span>
                  <Link
                    href={`/results?id=${item.id}`}
                    className="vm-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                  >
                    Open
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                    aria-label="Delete script"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
