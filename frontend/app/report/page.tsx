"use client";

import React, { Suspense, useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  Clock,
  Cpu,
  Zap,
  Sparkles,
  MonitorPlay,
  Wrench,
  ListChecks,
  Quote,
  Info,
  BarChart3,
  Loader2,
  RefreshCw,
  Save,
  Type,
  Image as ImageIcon,
  Megaphone,
  AlignLeft,
  Hash,
  Columns2,
} from "lucide-react";
import { api } from "@/services/api";
import {
  CATEGORY_META,
  IMPROVEMENT_FOCUS_AREAS,
  PLATFORMS,
  PLATFORM_DESCRIPTIONS,
  estimateClientDuration,
  formatRelativeDate,
} from "@/services/constants";
import type { PlatformType } from "@/types";
import { useActiveAnalysis } from "@/hooks/useActiveAnalysis";
import { ScoreRing } from "@/components/ScoreRing";
import { CategoryBar } from "@/components/CategoryBar";
import { CopyButton } from "@/components/CopyButton";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  ScriptSelector,
  SuccessBanner,
} from "@/components/Feedback";

type ReportTab = "analysis" | "hooks" | "improve" | "platform" | "toolkit";
type ToolKey = "titles" | "thumbnails" | "ctas" | "description" | "hashtags";

const TABS: Array<{ id: ReportTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "analysis", label: "Analysis", icon: BarChart3 },
  { id: "hooks", label: "Hook Lab", icon: Zap },
  { id: "improve", label: "Improved Script", icon: Sparkles },
  { id: "platform", label: "Platform", icon: MonitorPlay },
  { id: "toolkit", label: "Toolkit", icon: Wrench },
];

function ReportContent() {
  const { analyses, active, activeId, setActive, loading, error, setError, selectAnalysis } =
    useActiveAnalysis();

  const [tab, setTab] = useState<ReportTab>("analysis");
  const [notice, setNotice] = useState<string | null>(null);

  // Hook Lab state
  const [hooksBusy, setHooksBusy] = useState(false);

  // Improve Script state
  const [focusAreas, setFocusAreas] = useState<string[]>([...IMPROVEMENT_FOCUS_AREAS]);
  const [editableDraft, setEditableDraft] = useState("");
  const [improveBusy, setImproveBusy] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // Platform Optimization state
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformType>("YouTube Shorts");
  const [durationNote, setDurationNote] = useState("");
  const [platformBusy, setPlatformBusy] = useState(false);

  // Creator Toolkit state
  const [busyTool, setBusyTool] = useState<ToolKey | null>(null);
  const [hashtagPlatform, setHashtagPlatform] = useState<PlatformType | "">("");

  useEffect(() => {
    setEditableDraft(active?.improved_script?.improved_script || "");
    if (active) {
      setSelectedPlatform(active.platform);
    }
  }, [active?.id, active?.platform, active?.improved_script?.improved_script]);

  if (loading) return <LoadingState message="Loading script report..." />;
  if (!active) {
    return (
      <EmptyState
        title="No report generated yet"
        description="Paste a written video script on the main page to generate your analysis report."
        actionHref="/"
        actionLabel="Go to Script Input"
      />
    );
  }

  const { analysis, duration } = active;
  const origDuration = estimateClientDuration(active.original_script);
  const draftDuration = estimateClientDuration(editableDraft);
  const isDraftDirty =
    active.improved_script &&
    editableDraft.trim() !== active.improved_script.improved_script.trim();
  const currentOpt = active.platform_optimizations[selectedPlatform];
  const optDuration = currentOpt ? estimateClientDuration(currentOpt.optimized_script) : null;
  const tk = active.creator_toolkit;

  const handleGenerateHooks = async () => {
    setHooksBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.generateHooks(active.id);
      setActive({ ...active, hooks: result });
      setNotice("Generated 5 alternative hooks.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate hooks.");
    } finally {
      setHooksBusy(false);
    }
  };

  const handleImprove = async () => {
    if (focusAreas.length === 0) {
      setError("Select at least one focus area.");
      return;
    }
    setImproveBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await api.improveScript(active.id, focusAreas);
      setActive({ ...active, improved_script: result });
      setEditableDraft(result.improved_script);
      setNotice("Generated improved script.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to improve script.");
    } finally {
      setImproveBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!editableDraft.trim()) return;
    setSavingDraft(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.updateAnalysis(active.id, {
        improved_script_text: editableDraft.trim(),
      });
      setActive(updated);
      setNotice("Saved updated improved script.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save draft.");
    } finally {
      setSavingDraft(false);
    }
  };

  const handleOptimizePlatform = async () => {
    setPlatformBusy(true);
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
      setNotice(`Adapted script for ${selectedPlatform}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Platform optimization failed.");
    } finally {
      setPlatformBusy(false);
    }
  };

  const runToolkit = async (tool: ToolKey) => {
    setBusyTool(tool);
    setError(null);
    setNotice(null);
    try {
      if (tool === "titles") {
        const res = await api.generateTitles(active.id);
        setActive({ ...active, creator_toolkit: { ...tk, titles: res.titles } });
        setNotice("Generated 10 video titles.");
      } else if (tool === "thumbnails") {
        const res = await api.generateThumbnails(active.id);
        setActive({ ...active, creator_toolkit: { ...tk, thumbnail_texts: res.thumbnail_texts } });
        setNotice("Generated 5 thumbnail text suggestions.");
      } else if (tool === "ctas") {
        const res = await api.generateCTAs(active.id);
        setActive({ ...active, creator_toolkit: { ...tk, ctas: res.ctas } });
        setNotice("Generated 5 CTA alternatives.");
      } else if (tool === "description") {
        const res = await api.generateDescription(active.id);
        setActive({ ...active, creator_toolkit: { ...tk, description: res.description } });
        setNotice("Generated video description.");
      } else if (tool === "hashtags") {
        const target = (hashtagPlatform || active.platform) as PlatformType;
        const res = await api.generateHashtags(active.id, target);
        setActive({
          ...active,
          creator_toolkit: { ...tk, hashtags: res.hashtags, hashtags_platform: target },
        });
        setNotice(`Generated hashtags for ${target}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to generate ${tool}.`);
    } finally {
      setBusyTool(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
            <span className="rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 px-2.5 py-0.5 font-medium">
              {active.platform}
            </span>
            <span className="rounded-full bg-slate-800 border border-slate-700 text-slate-300 px-2.5 py-0.5">
              {active.category}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3.5 w-3.5" />
              {duration.formatted} ({duration.word_count} words)
            </span>
            <span className="inline-flex items-center gap-1">
              <Cpu className="h-3.5 w-3.5" />
              {active.model_used}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white truncate">
            {active.title}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generated {formatRelativeDate(active.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ScriptSelector
            analyses={analyses}
            activeId={activeId}
            onSelect={(id) => selectAnalysis(id, "/report")}
          />
          <a
            href={api.reportExportUrl(active.id)}
            className="vm-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Export TXT
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800/90 pb-3">
        {TABS.map(({ id, label, icon: Icon }) => {
          const isActive = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError(null);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                isActive
                  ? "bg-gradient-to-r from-violet-600/30 to-blue-500/20 text-white border border-violet-500/45"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent"
              }`}
            >
              <Icon className={`h-4 w-4 ${isActive ? "text-violet-300" : "text-slate-500"}`} />
              {label}
            </button>
          );
        })}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} />}

      {/* ================= TAB: ANALYSIS ================= */}
      {tab === "analysis" && (
        <div className="space-y-6">
          <div className="vm-card p-6 grid gap-6 md:grid-cols-[auto_1fr] items-center">
            <div className="flex flex-col items-center">
              <ScoreRing score={active.overall_score} />
              <p className="mt-2 max-w-[180px] text-center text-[11px] text-slate-500 leading-snug">
                Written script quality score — not viral probability.
              </p>
            </div>
            <div className="space-y-4 min-w-0">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                  Summary
                </h2>
                <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                  {analysis.script_summary}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Main Topic</p>
                  <p className="mt-1 text-sm text-slate-200">{analysis.main_topic}</p>
                </div>
                <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Audience Interpretation</p>
                  <p className="mt-1 text-sm text-slate-200">{analysis.target_audience_interpretation}</p>
                </div>
              </div>
              {analysis.uncertainty_notes.length > 0 && (
                <div className="rounded-xl border border-blue-500/25 bg-blue-500/8 px-3.5 py-2.5 text-xs text-blue-200 flex items-start gap-2">
                  <Info className="h-4 w-4 text-blue-400 mt-0.5 shrink-0" />
                  <div className="space-y-0.5">
                    {analysis.uncertainty_notes.map((n, i) => <p key={i}>{n}</p>)}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Hook Evaluation */}
          <div className="vm-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-400" /> Opening Hook Review
              </h2>
              <div className="flex flex-wrap gap-2 text-[11px] font-medium">
                <span className={`rounded-full px-2.5 py-0.5 border ${analysis.hook_analysis.is_specific ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-amber-500/30 bg-amber-500/10 text-amber-300"}`}>
                  {analysis.hook_analysis.is_specific ? "Specific" : "Generic"}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 border ${analysis.hook_analysis.creates_curiosity ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-amber-500/30 bg-amber-500/10 text-amber-300"}`}>
                  {analysis.hook_analysis.creates_curiosity ? "Creates Curiosity" : "Low Curiosity"}
                </span>
                <span className={`rounded-full px-2.5 py-0.5 border ${analysis.hook_analysis.relevant_to_topic ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-rose-500/30 bg-rose-500/10 text-rose-300"}`}>
                  {analysis.hook_analysis.relevant_to_topic ? "On-Topic" : "Off-Topic"}
                </span>
              </div>
            </div>
            {analysis.hook_analysis.original_hook && (
              <blockquote className="rounded-xl border-l-2 border-violet-500 bg-slate-900/70 px-4 py-3 text-sm text-slate-200 italic">
                &ldquo;{analysis.hook_analysis.original_hook}&rdquo;
              </blockquote>
            )}
            <p className="text-sm text-slate-300">{analysis.hook_analysis.assessment}</p>
          </div>

          {/* Strengths / Weaknesses / Priorities */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="vm-card p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" /> Strengths
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-300">
                {analysis.strengths.map((s, i) => (
                  <li key={i} className="flex gap-2"><span className="text-emerald-400">•</span><span>{s}</span></li>
                ))}
              </ul>
            </div>
            <div className="vm-card p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-amber-300 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" /> Weaknesses
              </h3>
              {analysis.weaknesses.length > 0 ? (
                <ul className="space-y-1.5 text-sm text-slate-300">
                  {analysis.weaknesses.map((w, i) => (
                    <li key={i} className="flex gap-2"><span className="text-amber-400">•</span><span>{w}</span></li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-emerald-300">No major weaknesses flagged.</p>
              )}
            </div>
            <div className="vm-card p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-violet-300 flex items-center gap-2">
                <ListChecks className="h-4 w-4" /> Priority Changes
              </h3>
              <ol className="space-y-1.5 text-sm text-slate-300">
                {analysis.improvement_priorities.map((p, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-xs font-bold text-violet-400 mt-0.5 tabular-nums">{i + 1}.</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* 8 Category Scores */}
          <div className="vm-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-white">Category Scores</h2>
            <div className="space-y-2">
              {CATEGORY_META.map(({ key, label, weight }, idx) => (
                <CategoryBar
                  key={key}
                  label={label}
                  weight={weight}
                  evaluation={analysis.category_scores[key]}
                  defaultOpen={idx === 0}
                />
              ))}
            </div>
          </div>

          {/* Passage Recommendations */}
          <div className="vm-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">Specific Recommendations</h2>
            {analysis.recommendations.length === 0 ? (
              <p className="text-sm text-emerald-300">No specific rewrites needed.</p>
            ) : (
              <div className="space-y-3">
                {analysis.recommendations.map((rec, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2 text-[11px] font-semibold uppercase">
                        <span className={`rounded-full px-2.5 py-0.5 border ${rec.priority === "high" ? "border-rose-500/35 bg-rose-500/15 text-rose-300" : rec.priority === "medium" ? "border-amber-500/35 bg-amber-500/15 text-amber-300" : "border-slate-600 bg-slate-800 text-slate-300"}`}>
                          {rec.priority}
                        </span>
                        <span className="rounded-full px-2.5 py-0.5 border border-blue-500/30 bg-blue-500/10 text-blue-300">
                          {rec.issue_type}
                        </span>
                        {rec.optional && (
                          <span className="rounded-full px-2.5 py-0.5 border border-slate-600 bg-slate-800 text-slate-300">
                            optional
                          </span>
                        )}
                      </div>
                      <CopyButton text={rec.recommended_replacement} label="Copy Fix" />
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-slate-800 bg-[#070b18]/80 p-3">
                        <p className="text-[11px] font-semibold uppercase text-slate-400 flex items-center gap-1 mb-1">
                          <Quote className="h-3 w-3" /> Original
                        </p>
                        <p className="text-sm text-slate-300">&ldquo;{rec.original_passage}&rdquo;</p>
                      </div>
                      <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/6 p-3">
                        <p className="text-[11px] font-semibold uppercase text-emerald-300 mb-1">Suggested Fix</p>
                        <p className="text-sm text-emerald-100">&ldquo;{rec.recommended_replacement}&rdquo;</p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <strong className="text-white">Issue:</strong> {rec.problem} — {rec.explanation}{" "}
                      <strong className="text-violet-300">Why it helps:</strong> {rec.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section-by-Section Analysis */}
          {analysis.section_analysis.length > 0 && (
            <div className="vm-card p-6 space-y-3">
              <h2 className="text-base font-semibold text-white">Section-by-Section Analysis</h2>
              <div className="space-y-3">
                {analysis.section_analysis.map((sec, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold px-2.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300">
                        Section {idx + 1}
                      </span>
                      <span className="text-slate-300 font-medium">{sec.section_purpose}</span>
                    </div>
                    <blockquote className="rounded-lg bg-[#070b18]/80 border border-slate-800 px-3 py-2 text-sm text-slate-300">
                      {sec.original_passage}
                    </blockquote>
                    <div className="grid gap-2 md:grid-cols-2 text-xs">
                      <p className="rounded-lg bg-emerald-500/6 border border-emerald-500/20 p-2.5 text-slate-300">
                        <strong className="text-emerald-300">Strength: </strong>{sec.strengths}
                      </p>
                      <p className="rounded-lg bg-amber-500/6 border border-amber-500/20 p-2.5 text-slate-300">
                        <strong className="text-amber-300">Weakness: </strong>{sec.weaknesses}
                      </p>
                    </div>
                    <p className="text-xs text-slate-300">
                      <strong className="text-white">Suggestion:</strong> {sec.suggested_improvement}{" "}
                      <span className="text-slate-400">({sec.explanation})</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: HOOK LAB ================= */}
      {tab === "hooks" && (
        <div className="space-y-5">
          <div className="vm-card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Hook Laboratory</h2>
              <p className="text-xs text-slate-400">5 grounded opening styles: Curiosity, Problem, Benefit, Storytelling, Bold statement.</p>
            </div>
            <button
              type="button"
              disabled={hooksBusy}
              onClick={handleGenerateHooks}
              className="vm-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm"
            >
              {hooksBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : active.hooks ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {hooksBusy ? "Generating..." : active.hooks ? "Regenerate Hooks" : "Generate 5 Hooks"}
            </button>
          </div>

          {!active.hooks ? (
            <div className="vm-card p-10 text-center text-sm text-slate-400">
              Click &ldquo;Generate 5 Hooks&rdquo; above to create alternatives grounded in this script.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {active.hooks.hooks.map((h, i) => (
                <div key={i} className={`vm-card p-5 space-y-3 ${i === active.hooks!.hooks.length - 1 && active.hooks!.hooks.length % 2 === 1 ? "md:col-span-2" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-violet-500/35 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-200">
                      {i + 1}. {h.hook_type}
                    </span>
                    <CopyButton text={h.hook_text} />
                  </div>
                  <p className="rounded-xl bg-[#070b18]/80 border border-slate-800 px-4 py-3 text-sm font-medium text-white">
                    &ldquo;{h.hook_text}&rdquo;
                  </p>
                  <p className="text-xs text-slate-300"><strong className="text-emerald-300">Why it works:</strong> {h.why_it_works}</p>
                  <p className="text-xs text-slate-300"><strong className="text-blue-300">Difference:</strong> {h.difference_from_original}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: IMPROVED SCRIPT ================= */}
      {tab === "improve" && (
        <div className="space-y-5">
          <div className="vm-card p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {IMPROVEMENT_FOCUS_AREAS.map((area) => {
                const selected = focusAreas.includes(area);
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setFocusAreas((p) => (p.includes(area) ? p.filter((x) => x !== area) : [...p, area]))}
                    className={`rounded-full px-3 py-1 text-xs font-medium border ${selected ? "border-violet-500/50 bg-violet-500/20 text-violet-200" : "border-slate-700 bg-slate-900/60 text-slate-400"}`}
                  >
                    {area}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" disabled={improveBusy} onClick={handleImprove} className="vm-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm">
                {improveBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : active.improved_script ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                {improveBusy ? "Improving..." : active.improved_script ? "Regenerate" : "Generate Improved Script"}
              </button>
              {active.improved_script && (
                <>
                  <CopyButton text={editableDraft} label="Copy" />
                  <a href={api.improvedExportUrl(active.id)} className="vm-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs">
                    <Download className="h-3.5 w-3.5" /> Download TXT
                  </a>
                  <button type="button" disabled={savingDraft || !isDraftDirty} onClick={handleSaveDraft} className="vm-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs">
                    {savingDraft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    {isDraftDirty ? "Save Edits" : "Saved"}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="vm-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Columns2 className="h-4 w-4 text-slate-400" /> Original ({origDuration.wordCount} words • {origDuration.formatted})
                </h3>
                <CopyButton text={active.original_script} />
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-4 text-sm text-slate-300 whitespace-pre-wrap leading-relaxed min-h-[340px] max-h-[520px] overflow-y-auto">
                {active.original_script}
              </div>
            </div>
            <div className="vm-card p-5 space-y-3 border-violet-500/25">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-violet-200">
                  Improved {editableDraft ? `(${draftDuration.wordCount} words • ${draftDuration.formatted})` : ""}
                </h3>
                {editableDraft && <CopyButton text={editableDraft} />}
              </div>
              {active.improved_script ? (
                <textarea
                  value={editableDraft}
                  onChange={(e) => setEditableDraft(e.target.value)}
                  className="vm-input w-full p-4 text-sm text-slate-100 leading-relaxed min-h-[340px] max-h-[520px] resize-y"
                />
              ) : (
                <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-700 p-8 text-sm text-slate-400 min-h-[340px]">
                  Click &ldquo;Generate Improved Script&rdquo; above.
                </div>
              )}
            </div>
          </div>

          {active.improved_script && (
            <div className="vm-card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Changes Made</h3>
              <p className="text-sm text-slate-300">{active.improved_script.summary_of_changes}</p>
              <div className="grid gap-2 md:grid-cols-2">
                {active.improved_script.major_changes.map((c, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-xs">
                    <strong className="text-violet-300">{c.area}: </strong>
                    <span className="text-slate-200">{c.description}</span>
                    <p className="text-slate-400 mt-1">{c.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: PLATFORM ================= */}
      {tab === "platform" && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {PLATFORMS.map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setSelectedPlatform(plat)}
                className={`text-left rounded-xl border p-4 transition-all ${selectedPlatform === plat ? "border-blue-500/60 bg-blue-500/12" : "border-slate-800 bg-slate-900/60 hover:border-slate-700"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{plat}</span>
                  {active.platform_optimizations[plat] && (
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">Saved</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">{PLATFORM_DESCRIPTIONS[plat]}</p>
              </button>
            ))}
          </div>

          <div className="vm-card p-5 flex flex-col md:flex-row md:items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">Duration / Scope Note (optional)</label>
              <input
                type="text"
                value={durationNote}
                onChange={(e) => setDurationNote(e.target.value)}
                placeholder="e.g., Under 45 seconds, or keep full tutorial detail"
                className="vm-input w-full px-3.5 py-2 text-sm"
              />
            </div>
            <button type="button" disabled={platformBusy} onClick={handleOptimizePlatform} className="vm-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm shrink-0">
              {platformBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {platformBusy ? "Optimizing..." : currentOpt ? `Re-optimize for ${selectedPlatform}` : `Optimize for ${selectedPlatform}`}
            </button>
          </div>

          {currentOpt && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="vm-card p-4">
                  <p className="text-xs font-semibold uppercase text-blue-300">Structure</p>
                  <p className="text-sm text-slate-200 mt-1">{currentOpt.structure_recommendation}</p>
                </div>
                <div className="vm-card p-4">
                  <p className="text-xs font-semibold uppercase text-violet-300">Pacing & Length</p>
                  <p className="text-sm text-slate-200 mt-1">{currentOpt.pacing_and_length_notes}</p>
                </div>
              </div>
              <div className="vm-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    {selectedPlatform} Script {optDuration ? `(${optDuration.wordCount} words • ${optDuration.formatted})` : ""}
                  </h3>
                  <CopyButton text={currentOpt.optimized_script} />
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-4 text-sm text-slate-100 whitespace-pre-wrap leading-relaxed">
                  {currentOpt.optimized_script}
                </div>
              </div>
              {currentOpt.platform_changes.length > 0 && (
                <div className="grid gap-3 md:grid-cols-2">
                  {currentOpt.platform_changes.map((c, idx) => (
                    <div key={idx} className="vm-card p-4 text-xs space-y-1">
                      <p className="font-semibold text-blue-300">{c.dimension}</p>
                      <p className="text-slate-200">{c.change_made}</p>
                      <p className="text-slate-400">{c.why}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: TOOLKIT ================= */}
      {tab === "toolkit" && (
        <div className="space-y-4">
          <div className="vm-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Type className="h-4 w-4 text-violet-400" /> 10 Video Titles</h3>
              <div className="flex gap-2">
                {tk.titles.length > 0 && <CopyButton text={tk.titles.join("\n")} label="Copy All" />}
                <button type="button" disabled={busyTool !== null} onClick={() => runToolkit("titles")} className="vm-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
                  {busyTool === "titles" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {tk.titles.length > 0 ? "Regenerate" : "Generate"}
                </button>
              </div>
            </div>
            {tk.titles.length > 0 && (
              <div className="grid gap-2 md:grid-cols-2">
                {tk.titles.map((t, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs sm:text-sm text-slate-100">
                    <span>{i + 1}. {t}</span>
                    <CopyButton text={t} label="Copy" className="px-2 py-1 shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="vm-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2"><ImageIcon className="h-4 w-4 text-blue-400" /> 5 Thumbnail Texts</h3>
                <button type="button" disabled={busyTool !== null} onClick={() => runToolkit("thumbnails")} className="vm-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
                  {busyTool === "thumbnails" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Generate
                </button>
              </div>
              {tk.thumbnail_texts.map((x, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm font-semibold text-blue-100">
                  <span>{x}</span><CopyButton text={x} label="Copy" className="px-2 py-1" />
                </div>
              ))}
            </div>

            <div className="vm-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Megaphone className="h-4 w-4 text-amber-400" /> 5 CTAs</h3>
                <button type="button" disabled={busyTool !== null} onClick={() => runToolkit("ctas")} className="vm-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
                  {busyTool === "ctas" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Generate
                </button>
              </div>
              {tk.ctas.map((x, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs sm:text-sm text-slate-200">
                  <span>{x}</span><CopyButton text={x} label="Copy" className="px-2 py-1 shrink-0" />
                </div>
              ))}
            </div>
          </div>

          <div className="vm-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2"><AlignLeft className="h-4 w-4 text-emerald-400" /> Video Description</h3>
              <div className="flex gap-2">
                {tk.description && <CopyButton text={tk.description} />}
                <button type="button" disabled={busyTool !== null} onClick={() => runToolkit("description")} className="vm-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
                  {busyTool === "description" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Generate
                </button>
              </div>
            </div>
            {tk.description && (
              <div className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-4 text-sm text-slate-200 whitespace-pre-wrap">{tk.description}</div>
            )}
          </div>

          <div className="vm-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Hash className="h-4 w-4 text-cyan-400" /> Hashtags</h3>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={hashtagPlatform || active.platform}
                  onChange={(e) => setHashtagPlatform(e.target.value as PlatformType)}
                  className="vm-input px-2.5 py-1.5 text-xs"
                >
                  {PLATFORMS.map((p) => <option key={p} value={p} className="bg-slate-900">{p}</option>)}
                </select>
                {tk.hashtags.length > 0 && <CopyButton text={tk.hashtags.join(" ")} label="Copy All" />}
                <button type="button" disabled={busyTool !== null} onClick={() => runToolkit("hashtags")} className="vm-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
                  {busyTool === "hashtags" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />} Generate
                </button>
              </div>
            </div>
            {tk.hashtags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tk.hashtags.map((tag, i) => (
                  <span key={i} className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-200">{tag}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading script report..." />}>
      <ReportContent />
    </Suspense>
  );
}
