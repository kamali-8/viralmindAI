"use client";

import React from "react";
import Link from "next/link";
import { FilePlus2, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import type { SavedAnalysisSummary } from "@/types";

export function EmptyState({
  title = "No saved scripts yet",
  description = "Analyze your first written video script to unlock structured scoring, hook alternatives, improvements, platform optimization, and creator tools.",
  actionHref = "/",
  actionLabel = "Upload a Script",
}: {
  title?: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="vm-card flex flex-col items-center justify-center text-center px-6 py-16">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/15 border border-violet-500/30 mb-5">
        <FilePlus2 className="h-7 w-7 text-violet-300" />
      </div>
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-slate-400 leading-relaxed">
        {description}
      </p>
      <Link
        href={actionHref}
        className="vm-btn-primary mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm"
      >
        <FilePlus2 className="h-4 w-4" />
        {actionLabel}
      </Link>
    </div>
  );
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
      <AlertTriangle className="h-4 w-4 text-rose-400 mt-0.5 shrink-0" />
      <div className="flex-1 leading-relaxed">{message}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-rose-300 hover:text-white shrink-0"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function LoadingState({ message = "Loading..." }: { message?: string }) {
  return (
    <div className="vm-card flex flex-col items-center justify-center py-16 px-6 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-violet-400 mb-3" />
      <p className="text-sm text-slate-300 font-medium">{message}</p>
    </div>
  );
}

export function ScriptSelector({
  analyses,
  activeId,
  onSelect,
}: {
  analyses: SavedAnalysisSummary[];
  activeId: number | null;
  onSelect: (id: number) => void;
}) {
  if (analyses.length === 0) return null;
  return (
    <div className="flex items-center gap-2.5">
      <label
        htmlFor="active-script-select"
        className="text-xs font-medium uppercase tracking-wider text-slate-400 whitespace-nowrap"
      >
        Active Script
      </label>
      <select
        id="active-script-select"
        value={activeId ?? ""}
        onChange={(e) => onSelect(Number(e.target.value))}
        className="vm-input px-3 py-2 text-sm min-w-[220px] max-w-[340px]"
      >
        {analyses.map((a) => (
          <option key={a.id} value={a.id} className="bg-slate-900 text-slate-100">
            {a.title} ({a.platform} • {a.overall_score}/100)
          </option>
        ))}
      </select>
    </div>
  );
}
