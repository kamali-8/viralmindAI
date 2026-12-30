"use client";

import React, { Suspense, useState } from "react";
import { Zap, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { api } from "@/services/api";
import { useActiveAnalysis } from "@/hooks/useActiveAnalysis";
import { CopyButton } from "@/components/CopyButton";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  ScriptSelector,
  SuccessBanner,
} from "@/components/Feedback";

function HooksContent() {
  const { analyses, active, activeId, setActive, loading, error, setError, selectAnalysis } =
    useActiveAnalysis();
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!active) return;
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.generateHooks(active.id);
      setActive({ ...active, hooks: result });
      setNotice("Generated 5 alternative hooks and saved them to this script.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate hooks.");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return <LoadingState message="Loading Hook Laboratory..." />;
  if (!active) return <EmptyState />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Zap className="h-6 w-6 text-amber-400" />
            Hook Laboratory
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Analyze your original opening and generate five non-clickbait alternatives grounded strictly in your script.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ScriptSelector
            analyses={analyses}
            activeId={activeId}
            onSelect={(id) => selectAnalysis(id, "/hooks")}
          />
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="vm-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Hooks...
              </>
            ) : active.hooks ? (
              <>
                <RefreshCw className="h-4 w-4" />
                Regenerate Hooks
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate 5 Hooks
              </>
            )}
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} />}

      {/* Original Hook Box */}
      <div className="vm-card p-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
            Original Opening Hook ({active.title})
          </h2>
          {active.analysis.hook_analysis.original_hook && (
            <CopyButton text={active.analysis.hook_analysis.original_hook} />
          )}
        </div>
        <blockquote className="rounded-xl border-l-2 border-slate-500 bg-slate-900/70 px-4 py-3 text-sm text-slate-200 italic leading-relaxed">
          &ldquo;
          {active.hooks?.original_hook ||
            active.analysis.hook_analysis.original_hook ||
            active.original_script.slice(0, 220)}
          &rdquo;
        </blockquote>
        <p className="text-sm text-slate-300 leading-relaxed">
          {active.hooks?.original_hook_assessment ||
            active.analysis.hook_analysis.assessment}
        </p>
      </div>

      {/* Generated Alternatives */}
      {!active.hooks ? (
        <div className="vm-card p-12 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/30">
            <Zap className="h-6 w-6 text-amber-300" />
          </div>
          <h3 className="text-lg font-semibold text-white">
            Ready to generate five tailored hooks
          </h3>
          <p className="mx-auto max-w-md text-sm text-slate-400">
            Click &ldquo;Generate 5 Hooks&rdquo; to create Curiosity-based, Problem-based, Benefit-based, Storytelling-based, and Bold statement openings grounded in this script.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {active.hooks.hooks.map((hook, idx) => (
            <div
              key={idx}
              className={`vm-card p-5 flex flex-col gap-3 ${
                idx === active.hooks!.hooks.length - 1 && active.hooks!.hooks.length % 2 === 1
                  ? "md:col-span-2"
                  : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-full border border-violet-500/35 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
                  {idx + 1}. {hook.hook_type}
                </span>
                <CopyButton text={hook.hook_text} />
              </div>

              <p className="rounded-xl bg-[#070b18]/80 border border-slate-800 px-4 py-3 text-sm sm:text-base font-medium text-white leading-relaxed">
                &ldquo;{hook.hook_text}&rdquo;
              </p>

              <div className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                <p>
                  <strong className="text-emerald-300">Why it may work:</strong>{" "}
                  {hook.why_it_works}
                </p>
                <p>
                  <strong className="text-blue-300">How it differs:</strong>{" "}
                  {hook.difference_from_original}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function HooksPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading Hook Laboratory..." />}>
      <HooksContent />
    </Suspense>
  );
}
