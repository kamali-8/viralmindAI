"use client";

import React, { Suspense } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Download,
  Clock,
  Cpu,
  Zap,
  ListChecks,
  Quote,
  Info,
} from "lucide-react";
import { api } from "@/services/api";
import { CATEGORY_META, formatRelativeDate } from "@/services/constants";
import { useActiveAnalysis } from "@/hooks/useActiveAnalysis";
import { ScoreRing } from "@/components/ScoreRing";
import { CategoryBar } from "@/components/CategoryBar";
import { CopyButton } from "@/components/CopyButton";
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from "@/components/Feedback";

function ReportContent() {
  const { active, loading, error, setError } = useActiveAnalysis();

  if (loading) return <LoadingState message="Loading analysis report..." />;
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mb-1">
            <span className="rounded-full bg-violet-50 border border-violet-200 text-violet-700 px-2.5 py-0.5 font-medium">
              {active.platform}
            </span>
            <span className="rounded-full bg-slate-100 border border-slate-200 text-slate-700 px-2.5 py-0.5">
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
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 truncate">
            {active.title}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generated {formatRelativeDate(active.created_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={api.reportExportUrl(active.id)}
            className="vm-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            Export TXT
          </a>
        </div>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      {/* Analysis Report */}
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
              <h2 className="text-xs font-semibold uppercase tracking-wider text-violet-700">
                Summary
              </h2>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {analysis.script_summary}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Main Topic
                </p>
                <p className="mt-1 text-sm text-slate-800">{analysis.main_topic}</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Audience Interpretation
                </p>
                <p className="mt-1 text-sm text-slate-800">
                  {analysis.target_audience_interpretation}
                </p>
              </div>
            </div>
            {analysis.uncertainty_notes.length > 0 && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800 flex items-start gap-2">
                <Info className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  {analysis.uncertainty_notes.map((n, i) => (
                    <p key={i}>{n}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hook Evaluation */}
        <div className="vm-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" /> Opening Hook Review
            </h2>
            <div className="flex flex-wrap gap-2 text-[11px] font-medium">
              <span
                className={`rounded-full px-2.5 py-0.5 border ${
                  analysis.hook_analysis.is_specific
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                {analysis.hook_analysis.is_specific ? "Specific" : "Generic"}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 border ${
                  analysis.hook_analysis.creates_curiosity
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                {analysis.hook_analysis.creates_curiosity
                  ? "Creates Curiosity"
                  : "Low Curiosity"}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 border ${
                  analysis.hook_analysis.relevant_to_topic
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {analysis.hook_analysis.relevant_to_topic ? "On-Topic" : "Off-Topic"}
              </span>
            </div>
          </div>
          {analysis.hook_analysis.original_hook && (
            <blockquote className="rounded-xl border-l-2 border-violet-500 bg-slate-50 px-4 py-3 text-sm text-slate-800 italic">
              &ldquo;{analysis.hook_analysis.original_hook}&rdquo;
            </blockquote>
          )}
          <p className="text-sm text-slate-700">{analysis.hook_analysis.assessment}</p>
        </div>

        {/* Strengths / Weaknesses / Priorities */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="vm-card p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> Strengths
            </h3>
            <ul className="space-y-1.5 text-sm text-slate-700">
              {analysis.strengths.map((s, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-emerald-600">•</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="vm-card p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-amber-700 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Weaknesses
            </h3>
            {analysis.weaknesses.length > 0 ? (
              <ul className="space-y-1.5 text-sm text-slate-700">
                {analysis.weaknesses.map((w, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-amber-600">•</span>
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-700">No major weaknesses flagged.</p>
            )}
          </div>
          <div className="vm-card p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-violet-700 flex items-center gap-2">
              <ListChecks className="h-4 w-4" /> Priority Changes
            </h3>
            <ol className="space-y-1.5 text-sm text-slate-700">
              {analysis.improvement_priorities.map((p, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-xs font-bold text-violet-600 mt-0.5 tabular-nums">
                    {i + 1}.
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* 8 Category Scores */}
        <div className="vm-card p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Category Scores</h2>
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
          <h2 className="text-base font-semibold text-slate-900">
            Specific Recommendations
          </h2>
          {analysis.recommendations.length === 0 ? (
            <p className="text-sm text-emerald-700">No specific rewrites needed.</p>
          ) : (
            <div className="space-y-3">
              {analysis.recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2 text-[11px] font-semibold uppercase">
                      <span
                        className={`rounded-full px-2.5 py-0.5 border ${
                          rec.priority === "high"
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : rec.priority === "medium"
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        {rec.priority}
                      </span>
                      <span className="rounded-full px-2.5 py-0.5 border border-blue-200 bg-blue-50 text-blue-700">
                        {rec.issue_type}
                      </span>
                      {rec.optional && (
                        <span className="rounded-full px-2.5 py-0.5 border border-slate-300 bg-white text-slate-700">
                          optional
                        </span>
                      )}
                    </div>
                    <CopyButton text={rec.recommended_replacement} label="Copy Fix" />
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <p className="text-[11px] font-semibold uppercase text-slate-500 flex items-center gap-1 mb-1">
                        <Quote className="h-3 w-3" /> Original
                      </p>
                      <p className="text-sm text-slate-700">
                        &ldquo;{rec.original_passage}&rdquo;
                      </p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <p className="text-[11px] font-semibold uppercase text-emerald-700 mb-1">
                        Suggested Fix
                      </p>
                      <p className="text-sm text-emerald-900">
                        &ldquo;{rec.recommended_replacement}&rdquo;
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong className="text-slate-900">Issue:</strong> {rec.problem} —{" "}
                    {rec.explanation}{" "}
                    <strong className="text-violet-700">Why it helps:</strong>{" "}
                    {rec.reason}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section-by-Section Analysis */}
        {analysis.section_analysis.length > 0 && (
          <div className="vm-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Section-by-Section Analysis
            </h2>
            <div className="space-y-3">
              {analysis.section_analysis.map((sec, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold px-2.5 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-violet-700">
                      Section {idx + 1}
                    </span>
                    <span className="text-slate-700 font-medium">
                      {sec.section_purpose}
                    </span>
                  </div>
                  <blockquote className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-slate-700">
                    {sec.original_passage}
                  </blockquote>
                  <div className="grid gap-2 md:grid-cols-2 text-xs">
                    <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-slate-700">
                      <strong className="text-emerald-700">Strength: </strong>
                      {sec.strengths}
                    </p>
                    <p className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-slate-700">
                      <strong className="text-amber-700">Weakness: </strong>
                      {sec.weaknesses}
                    </p>
                  </div>
                  <p className="text-xs text-slate-700">
                    <strong className="text-slate-900">Suggestion:</strong>{" "}
                    {sec.suggested_improvement}{" "}
                    <span className="text-slate-500">({sec.explanation})</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading analysis report..." />}>
      <ReportContent />
    </Suspense>
  );
}
