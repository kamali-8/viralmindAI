"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  FileText,
  Clock,
  Type,
  Loader2,
  ArrowRight,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Cpu,
} from "lucide-react";
import { api } from "@/services/api";
import {
  CATEGORIES,
  PLATFORMS,
  PLATFORM_DESCRIPTIONS,
  estimateClientDuration,
  formatRelativeDate,
  scoreColorClasses,
} from "@/services/constants";
import type {
  CategoryType,
  OllamaStatus,
  PlatformType,
  SavedAnalysisSummary,
} from "@/types";
import { ErrorBanner } from "@/components/Feedback";

export default function ScriptInputPage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [script, setScript] = useState("");
  const [platform, setPlatform] = useState<PlatformType>("YouTube Long-form");
  const [category, setCategory] = useState<CategoryType>("Educational");
  const [targetAudience, setTargetAudience] = useState("");
  const [tone, setTone] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [ollama, setOllama] = useState<OllamaStatus | null>(null);
  const [savedScripts, setSavedScripts] = useState<SavedAnalysisSummary[]>([]);

  const metrics = useMemo(() => estimateClientDuration(script), [script]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.ollamaStatus().catch(() => null),
      api.listAnalyses().catch(() => []),
    ]).then(([st, list]) => {
      if (!active) return;
      setOllama(st);
      setSavedScripts(list);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!analyzing) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [analyzing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Please enter a script title.");
      return;
    }
    if (!script.trim()) {
      setError("Please paste a written video script.");
      return;
    }

    setAnalyzing(true);
    try {
      const saved = await api.createAnalysis({
        title: title.trim(),
        script: script.trim(),
        platform,
        category,
        target_audience: targetAudience.trim(),
        tone: tone.trim(),
      });
      router.push(`/report?id=${saved.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate report.");
      setAnalyzing(false);
    }
  };

  const handleDelete = async (item: SavedAnalysisSummary) => {
    const ok = window.confirm(`Delete "${item.title}"?`);
    if (!ok) return;
    try {
      await api.deleteAnalysis(item.id);
      setSavedScripts((prev) => prev.filter((x) => x.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete script.");
    }
  };

  return (
    <div className="space-y-8">
      {/* Header + Compact Ollama Status */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Analyze Written Script
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Paste your written video script below to generate your analysis report.
          </p>
        </div>

        {ollama && (
          <Link
            href="/settings"
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shrink-0 transition-opacity hover:opacity-90 ${
              ollama.connected && ollama.model_installed
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {ollama.connected && ollama.model_installed ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
            <Cpu className="h-3.5 w-3.5 opacity-80" />
            <span>{ollama.configured_model}</span>
          </Link>
        )}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Main Script Form */}
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
        {/* Left: Script Text */}
        <div className="lg:col-span-2 vm-card p-5 sm:p-6 space-y-4">
          <div>
            <label
              htmlFor="script-title"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Script Title <span className="text-rose-500">*</span>
            </label>
            <input
              id="script-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 5 Practical AI Workflows for Solo Creators"
              maxLength={200}
              className="vm-input w-full px-3.5 py-2.5 text-sm"
              required
            />
          </div>

          {/* Script Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="script-content"
                className="block text-sm font-medium text-slate-700"
              >
                Script Content <span className="text-rose-500">*</span>
              </label>
              {script && (
                <button
                  type="button"
                  onClick={() => setScript("")}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  Clear
                </button>
              )}
            </div>
            <textarea
              id="script-content"
              value={script}
              onChange={(e) => setScript(e.target.value)}
              rows={15}
              placeholder="Paste your complete written video script here..."
              className="vm-input w-full px-4 py-3 text-sm leading-relaxed resize-y"
              required
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-600 border-t border-slate-200">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <FileText className="h-3.5 w-3.5 text-violet-600" />
              <strong className="text-slate-900">{metrics.wordCount.toLocaleString()}</strong> words
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Type className="h-3.5 w-3.5 text-blue-600" />
              <strong className="text-slate-900">{metrics.charCount.toLocaleString()}</strong> chars
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-emerald-600" />
              Est. <strong className="text-slate-900">{metrics.formatted}</strong>
              {metrics.wordCount > 0 && (
                <span className="text-slate-500">({metrics.rangeFormatted})</span>
              )}
            </span>
          </div>
        </div>

        {/* Right: Context & Generate Button */}
        <div className="vm-card p-5 sm:p-6 space-y-4 h-fit">
          <h2 className="text-base font-semibold text-slate-900">Script Context</h2>

          <div>
            <label htmlFor="platform-select" className="block text-sm font-medium text-slate-700 mb-1.5">
              Target Platform
            </label>
            <select
              id="platform-select"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as PlatformType)}
              className="vm-input w-full px-3 py-2.5 text-sm"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p} className="bg-white text-slate-900">
                  {p}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              {PLATFORM_DESCRIPTIONS[platform]}
            </p>
          </div>

          <div>
            <label htmlFor="category-select" className="block text-sm font-medium text-slate-700 mb-1.5">
              Content Category
            </label>
            <select
              id="category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryType)}
              className="vm-input w-full px-3 py-2.5 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c} className="bg-white text-slate-900">
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="target-audience" className="block text-sm font-medium text-slate-700 mb-1.5">
              Target Audience <span className="text-xs font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="target-audience"
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              maxLength={500}
              placeholder="e.g., Beginner creators, small business owners"
              className="vm-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="tone-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Tone <span className="text-xs font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="tone-input"
              type="text"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              maxLength={200}
              placeholder="e.g., Direct, calm, conversational"
              className="vm-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={analyzing}
            className="vm-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm mt-2"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Report ({elapsedSeconds}s)...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Report
              </>
            )}
          </button>

          {analyzing && (
            <p className="text-xs text-slate-500 text-center leading-relaxed">
              Analyzing your script with local Ollama ({ollama?.configured_model || "qwen2.5:3b"}). First run loads the model into memory.
            </p>
          )}
        </div>
      </form>

      {/* Compact Saved Reports List */}
      {savedScripts.length > 0 && (
        <div className="vm-card p-5 sm:p-6 space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Saved Reports ({savedScripts.length})
          </h2>
          <div className="divide-y divide-slate-200">
            {savedScripts.map((item) => {
              const badge = scoreColorClasses(item.overall_score).badge;
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/report?id=${item.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-violet-700 truncate block"
                    >
                      {item.title}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.platform} • {item.category} • {item.estimated_duration} •{" "}
                      {formatRelativeDate(item.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${badge}`}>
                      {item.overall_score}/100
                    </span>
                    <Link
                      href={`/report?id=${item.id}`}
                      className="vm-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                    >
                      Open Report
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                      aria-label="Delete report"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
