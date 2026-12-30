"use client";

import React, { Suspense, useEffect, useState } from "react";
import { MonitorPlay, Loader2, Sparkles, RefreshCw } from "lucide-react";
import { api } from "@/services/api";
import { PLATFORMS, PLATFORM_DESCRIPTIONS, estimateClientDuration } from "@/services/constants";
import type { PlatformType } from "@/types";
import { useActiveAnalysis } from "@/hooks/useActiveAnalysis";
import { CopyButton } from "@/components/CopyButton";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  ScriptSelector,
  SuccessBanner,
} from "@/components/Feedback";

function PlatformContent() {
  const { analyses, active, activeId, setActive, loading, error, setError, selectAnalysis } =
    useActiveAnalysis();

  const [selectedPlatform, setSelectedPlatform] =
    useState<PlatformType>("YouTube Shorts");
  const [durationNote, setDurationNote] = useState("");
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (active) {
      setSelectedPlatform(active.platform);
    }
  }, [active?.id, active?.platform]);

  const handleOptimize = async () => {
    if (!active) return;
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.optimizePlatform(
        active.id,
        selectedPlatform,
        durationNote.trim()
      );
      setActive({
        ...active,
        platform_optimizations: {
          ...active.platform_optimizations,
          [selectedPlatform]: result,
        },
      });
      setNotice(`Adapted script for ${selectedPlatform} and saved it.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Platform optimization failed.");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <LoadingState message="Loading Platform Optimization..." />;
  if (!active) return <EmptyState />;

  const currentOpt = active.platform_optimizations[selectedPlatform];
  const optDuration = currentOpt ? estimateClientDuration(currentOpt.optimized_script) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <MonitorPlay className="h-6 w-6 text-blue-400" />
            Platform Optimization
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Adapt structure, pacing, openings, and CTAs specifically for each platform format without blindly cutting depth.
          </p>
        </div>
        <ScriptSelector
          analyses={analyses}
          activeId={activeId}
          onSelect={(id) => selectAnalysis(id, "/platform")}
        />
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} />}

      {/* Platform Selector Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {PLATFORMS.map((plat) => {
          const isSelected = selectedPlatform === plat;
          const isSaved = Boolean(active.platform_optimizations[plat]);
          return (
            <button
              key={plat}
              type="button"
              onClick={() => setSelectedPlatform(plat)}
              className={`text-left rounded-xl border p-4 transition-all ${
                isSelected
                  ? "border-blue-500/60 bg-blue-500/12 shadow-lg shadow-blue-950/30"
                  : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{plat}</span>
                {isSaved && (
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                    Saved
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                {PLATFORM_DESCRIPTIONS[plat]}
              </p>
            </button>
          );
        })}
      </div>

      {/* Controls */}
      <div className="vm-card p-5 flex flex-col md:flex-row md:items-end gap-4">
        <div className="flex-1">
          <label
            htmlFor="intended-duration"
            className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-1.5"
          >
            Intended Duration / Scope Note{" "}
            <span className="normal-case font-normal text-slate-500">(optional)</span>
          </label>
          <input
            id="intended-duration"
            type="text"
            value={durationNote}
            onChange={(e) => setDurationNote(e.target.value)}
            placeholder="e.g., Keep under 45 seconds, OR preserve full 8-minute walkthrough detail"
            maxLength={200}
            className="vm-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={handleOptimize}
          className="vm-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm shrink-0"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Optimizing for {selectedPlatform}...
            </>
          ) : currentOpt ? (
            <>
              <RefreshCw className="h-4 w-4" />
              Re-optimize for {selectedPlatform}
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Optimize for {selectedPlatform}
            </>
          )}
        </button>
      </div>

      {/* Output */}
      {!currentOpt ? (
        <div className="vm-card p-12 text-center space-y-3">
          <MonitorPlay className="h-8 w-8 text-blue-400 mx-auto" />
          <h3 className="text-lg font-semibold text-white">
            No {selectedPlatform} adaptation saved yet
          </h3>
          <p className="mx-auto max-w-md text-sm text-slate-400">
            Click &ldquo;Optimize for {selectedPlatform}&rdquo; to tailor the opening, structure, pacing, sentence rhythm, and CTA to this format.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="vm-card p-5 space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                Structure Recommendation
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed">
                {currentOpt.structure_recommendation}
              </p>
            </div>
            <div className="vm-card p-5 space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                Pacing &amp; Length Notes
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed">
                {currentOpt.pacing_and_length_notes}
              </p>
            </div>
          </div>

          <div className="vm-card p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {selectedPlatform} Adapted Script
                </h3>
                {optDuration && (
                  <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                    {optDuration.wordCount} words • Est. {optDuration.formatted} ({optDuration.rangeFormatted})
                  </p>
                )}
              </div>
              <CopyButton text={currentOpt.optimized_script} label="Copy Script" />
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-4 text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
              {currentOpt.optimized_script}
            </div>
          </div>

          {currentOpt.platform_changes.length > 0 && (
            <div className="vm-card p-6 space-y-3">
              <h3 className="text-base font-semibold text-white">
                What Changed &amp; Why
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {currentOpt.platform_changes.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs sm:text-sm space-y-1 leading-relaxed"
                  >
                    <p className="font-semibold text-blue-300">{c.dimension}</p>
                    <p className="text-slate-200">{c.change_made}</p>
                    <p className="text-slate-400">Why: {c.why}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PlatformPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading Platform Optimization..." />}>
      <PlatformContent />
    </Suspense>
  );
}
