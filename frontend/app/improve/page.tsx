"use client";

import React, { Suspense, useEffect, useState } from "react";
import {
  Sparkles,
  Loader2,
  Download,
  Save,
  RefreshCw,
  CheckCircle2,
  Columns2,
} from "lucide-react";
import { api } from "@/services/api";
import { IMPROVEMENT_FOCUS_AREAS, estimateClientDuration } from "@/services/constants";
import { useActiveAnalysis } from "@/hooks/useActiveAnalysis";
import { CopyButton } from "@/components/CopyButton";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  ScriptSelector,
  SuccessBanner,
} from "@/components/Feedback";

function ImproveContent() {
  const { analyses, active, activeId, setActive, loading, error, setError, selectAnalysis } =
    useActiveAnalysis();

  const [focusAreas, setFocusAreas] = useState<string[]>([...IMPROVEMENT_FOCUS_AREAS]);
  const [editableDraft, setEditableDraft] = useState("");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setEditableDraft(active?.improved_script?.improved_script || "");
  }, [active?.id, active?.improved_script?.improved_script]);

  const toggleFocus = (area: string) => {
    setFocusAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const handleGenerate = async () => {
    if (!active) return;
    if (focusAreas.length === 0) {
      setError("Please select at least one focus area to improve.");
      return;
    }
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.improveScript(active.id, focusAreas);
      setActive({ ...active, improved_script: result });
      setEditableDraft(result.improved_script);
      setNotice("Improved script generated and saved to SQLite.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to improve script.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!active || !editableDraft.trim()) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.updateAnalysis(active.id, {
        improved_script_text: editableDraft.trim(),
      });
      setActive(updated);
      setNotice("Saved your updated improved script version.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save updated script.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading Script Improvement Studio..." />;
  if (!active) return <EmptyState />;

  const origDuration = estimateClientDuration(active.original_script);
  const draftDuration = estimateClientDuration(editableDraft);
  const isDirty =
    active.improved_script &&
    editableDraft.trim() !== active.improved_script.improved_script.trim();

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Sparkles className="h-6 w-6 text-violet-400" />
            Script Improvement Studio
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Generate a meaning-preserving rewrite, compare it side-by-side, edit, save, copy, or export as TXT.
          </p>
        </div>
        <ScriptSelector
          analyses={analyses}
          activeId={activeId}
          onSelect={(id) => selectAnalysis(id, "/improve")}
        />
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} />}

      {/* Focus Areas Selector */}
      <div className="vm-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Focus Areas</h2>
            <p className="text-xs text-slate-400">
              Select which dimensions the AI should focus on improving while preserving your facts and tone.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFocusAreas([...IMPROVEMENT_FOCUS_AREAS])}
              className="text-xs text-violet-300 hover:text-violet-200"
            >
              Select all
            </button>
            <span className="text-slate-600">•</span>
            <button
              type="button"
              onClick={() => setFocusAreas([])}
              className="text-xs text-slate-400 hover:text-slate-200"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {IMPROVEMENT_FOCUS_AREAS.map((area) => {
            const selected = focusAreas.includes(area);
            return (
              <button
                key={area}
                type="button"
                onClick={() => toggleFocus(area)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                  selected
                    ? "border-violet-500/50 bg-violet-500/20 text-violet-200"
                    : "border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200"
                }`}
              >
                {area}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerate}
            className="vm-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Improved Script...
              </>
            ) : active.improved_script ? (
              <>
                <RefreshCw className="h-4 w-4" />
                Regenerate Improved Script
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate Improved Script
              </>
            )}
          </button>

          {active.improved_script && (
            <>
              <CopyButton text={editableDraft} label="Copy Improved Script" />
              <a
                href={api.improvedExportUrl(active.id)}
                className="vm-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                Download TXT
              </a>
              <button
                type="button"
                disabled={saving || !editableDraft.trim() || !isDirty}
                onClick={handleSaveEdits}
                className="vm-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {isDirty ? "Save Edits" : "Saved"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="vm-card p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Columns2 className="h-4 w-4 text-slate-400" />
                Original Script
              </h3>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                {origDuration.wordCount} words • Est. {origDuration.formatted}
              </p>
            </div>
            <CopyButton text={active.original_script} label="Copy Original" />
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-4 text-sm text-slate-300 leading-relaxed whitespace-pre-wrap min-h-[380px] max-h-[560px] overflow-y-auto">
            {active.original_script}
          </div>
        </div>

        <div className="vm-card p-5 flex flex-col gap-3 border-violet-500/25">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-violet-200 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-400" />
                Improved Script {isDirty ? "(Unsaved edits)" : ""}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                {editableDraft
                  ? `${draftDuration.wordCount} words • Est. ${draftDuration.formatted}`
                  : "Not generated yet"}
              </p>
            </div>
            {editableDraft && <CopyButton text={editableDraft} label="Copy" />}
          </div>
          {active.improved_script ? (
            <textarea
              value={editableDraft}
              onChange={(e) => setEditableDraft(e.target.value)}
              className="vm-input w-full p-4 text-sm text-slate-100 leading-relaxed min-h-[380px] max-h-[560px] resize-y"
              aria-label="Editable improved script"
            />
          ) : (
            <div className="flex-1 flex items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-8 text-center min-h-[380px]">
              <p className="max-w-xs text-sm text-slate-400">
                Choose your focus areas above and click &ldquo;Generate Improved Script&rdquo; to create a refined version.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Summary & Major Changes */}
      {active.improved_script && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="vm-card p-5 lg:col-span-2 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Summary of Changes</h3>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                {active.improved_script.summary_of_changes}
              </p>
            </div>
            {active.improved_script.major_changes.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-800">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Major Changes Explained
                </h4>
                {active.improved_script.major_changes.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-xs leading-relaxed"
                  >
                    <span className="font-semibold text-violet-300">{c.area}: </span>
                    <span className="text-slate-200">{c.description}</span>
                    <p className="mt-1 text-slate-400">Why: {c.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="vm-card p-5 space-y-3">
            <h3 className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Preserved Elements
            </h3>
            {active.improved_script.preserved_elements.length > 0 ? (
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                {active.improved_script.preserved_elements.map((item, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="text-emerald-400">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                Original facts, message, and intent were preserved.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ImprovePage() {
  return (
    <Suspense fallback={<LoadingState message="Loading Script Improvement Studio..." />}>
      <ImproveContent />
    </Suspense>
  );
}
