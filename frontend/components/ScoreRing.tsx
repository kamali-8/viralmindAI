"use client";

import React from "react";

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function ScoreRing({
  score,
  size = 148,
  strokeWidth = 11,
  label = "Content Quality",
}: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const gradId = `score-grad-${size}`;
  const startColor =
    clamped >= 80 ? "#10b981" : clamped >= 60 ? "#3b82f6" : clamped >= 40 ? "#f59e0b" : "#f43f5e";
  const endColor =
    clamped >= 80 ? "#34d399" : clamped >= 60 ? "#8b5cf6" : clamped >= 40 ? "#fb923c" : "#fb7185";

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={startColor} />
            <stop offset="100%" stopColor={endColor} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148, 163, 184, 0.25)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 600ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-4xl font-bold tabular-nums tracking-tight text-slate-900">
          {clamped}
        </span>
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 mt-0.5">
          / 100
        </span>
        {label && (
          <span className="text-[10px] text-slate-500 mt-0.5">{label}</span>
        )}
      </div>
    </div>
  );
}
