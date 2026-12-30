"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, CheckCircle2, AlertCircle } from "lucide-react";
import type { CategoryEvaluation } from "@/types";
import { scoreColorClasses } from "@/services/constants";

interface CategoryBarProps {
  label: string;
  weight: number;
  evaluation: CategoryEvaluation;
  defaultOpen?: boolean;
}

export function CategoryBar({
  label,
  weight,
  evaluation,
  defaultOpen = false,
}: CategoryBarProps) {
  const [open, setOpen] = useState(defaultOpen);
  const colors = scoreColorClasses(evaluation.score);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden transition-colors hover:border-slate-300">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-4 px-4 py-3.5 text-left"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-slate-900 truncate">
                {label}
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200 shrink-0">
                {weight}% weight
              </span>
            </div>
            <span className={`text-sm font-bold tabular-nums ${colors.text} shrink-0`}>
              {evaluation.score}/100
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className={`h-full rounded-full ${colors.bg} transition-all duration-500`}
              style={{ width: `${Math.max(2, Math.min(100, evaluation.score))}%` }}
            />
          </div>
        </div>
        <span className="text-slate-500 shrink-0">
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {open && (
        <div className="px-4 pb-4 pt-3 border-t border-slate-200 bg-white space-y-3 text-sm">
          <p className="text-slate-700 leading-relaxed">{evaluation.explanation}</p>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 mb-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                What is working
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {evaluation.what_is_working}
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 mb-1">
                <AlertCircle className="h-3.5 w-3.5" />
                What needs improvement
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {evaluation.what_needs_improvement}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
