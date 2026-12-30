"use client";

import React, { Suspense, useState } from "react";
import {
  Wrench,
  Loader2,
  Type,
  Image as ImageIcon,
  Megaphone,
  AlignLeft,
  Hash,
  Sparkles,
} from "lucide-react";
import { api } from "@/services/api";
import { PLATFORMS } from "@/services/constants";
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

type ToolKey = "titles" | "thumbnails" | "ctas" | "description" | "hashtags";

function ToolkitContent() {
  const { analyses, active, activeId, setActive, loading, error, setError, selectAnalysis } =
    useActiveAnalysis();

  const [busyTool, setBusyTool] = useState<ToolKey | null>(null);
  const [hashtagPlatform, setHashtagPlatform] = useState<PlatformType | "">("");
  const [notice, setNotice] = useState<string | null>(null);

  const runTool = async (tool: ToolKey) => {
    if (!active) return;
    setBusyTool(tool);
    setError(null);
    setNotice(null);
    try {
      if (tool === "titles") {
        const res = await api.generateTitles(active.id);
        setActive({
          ...active,
          creator_toolkit: { ...active.creator_toolkit, titles: res.titles },
        });
        setNotice("Generated 10 grounded video titles.");
      } else if (tool === "thumbnails") {
        const res = await api.generateThumbnails(active.id);
        setActive({
          ...active,
          creator_toolkit: {
            ...active.creator_toolkit,
            thumbnail_texts: res.thumbnail_texts,
          },
        });
        setNotice("Generated 5 thumbnail text suggestions.");
      } else if (tool === "ctas") {
        const res = await api.generateCTAs(active.id);
        setActive({
          ...active,
          creator_toolkit: { ...active.creator_toolkit, ctas: res.ctas },
        });
        setNotice("Generated 5 CTA alternatives.");
      } else if (tool === "description") {
        const res = await api.generateDescription(active.id);
        setActive({
          ...active,
          creator_toolkit: {
            ...active.creator_toolkit,
            description: res.description,
          },
        });
        setNotice("Generated video description.");
      } else if (tool === "hashtags") {
        const target = (hashtagPlatform || active.platform) as PlatformType;
        const res = await api.generateHashtags(active.id, target);
        setActive({
          ...active,
          creator_toolkit: {
            ...active.creator_toolkit,
            hashtags: res.hashtags,
            hashtags_platform: target,
          },
        });
        setNotice(`Generated hashtags for ${target}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to generate ${tool}.`);
    } finally {
      setBusyTool(null);
    }
  };

  if (loading) return <LoadingState message="Loading Creator Toolkit..." />;
  if (!active) return <EmptyState />;

  const tk = active.creator_toolkit;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Wrench className="h-6 w-6 text-emerald-400" />
            Creator Toolkit
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Generate grounded titles, thumbnail text, CTAs, descriptions, and hashtags based solely on your written script.
          </p>
        </div>
        <ScriptSelector
          analyses={analyses}
          activeId={activeId}
          onSelect={(id) => selectAnalysis(id, "/toolkit")}
        />
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {notice && <SuccessBanner message={notice} />}

      {/* 1. Video Titles (10) */}
      <div className="vm-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Type className="h-4 w-4 text-violet-400" />
              Video Title Generator (10 Titles)
            </h2>
            <p className="text-xs text-slate-400">
              Relevant, non-clickbait titles rooted in the actual script topic.
            </p>
          </div>
          <div className="flex gap-2">
            {tk.titles.length > 0 && (
              <CopyButton text={tk.titles.join("\n")} label="Copy All" />
            )}
            <button
              type="button"
              disabled={busyTool !== null}
              onClick={() => runTool("titles")}
              className="vm-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              {busyTool === "titles" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {tk.titles.length > 0 ? "Regenerate" : "Generate Titles"}
            </button>
          </div>
        </div>
        {tk.titles.length > 0 && (
          <div className="grid gap-2 md:grid-cols-2">
            {tk.titles.map((t, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2.5"
              >
                <span className="text-sm text-slate-100 leading-snug">
                  <span className="text-slate-500 mr-2 tabular-nums text-xs">{idx + 1}.</span>
                  {t}
                </span>
                <CopyButton text={t} label="Copy" className="shrink-0 px-2.5 py-1" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Thumbnail Text (5) & 3. CTAs (5) */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="vm-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-blue-400" />
                Thumbnail Text (5)
              </h2>
              <p className="text-xs text-slate-400">Short 2–5 word visual hooks.</p>
            </div>
            <button
              type="button"
              disabled={busyTool !== null}
              onClick={() => runTool("thumbnails")}
              className="vm-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              {busyTool === "thumbnails" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {tk.thumbnail_texts.length > 0 ? "Regenerate" : "Generate"}
            </button>
          </div>
          {tk.thumbnail_texts.length > 0 && (
            <div className="space-y-2">
              {tk.thumbnail_texts.map((text, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2.5"
                >
                  <span className="text-sm font-bold tracking-wide text-blue-100">
                    {text}
                  </span>
                  <CopyButton text={text} label="Copy" className="px-2.5 py-1 shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="vm-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-amber-400" />
                CTA Generator (5)
              </h2>
              <p className="text-xs text-slate-400">Natural closing calls to action.</p>
            </div>
            <button
              type="button"
              disabled={busyTool !== null}
              onClick={() => runTool("ctas")}
              className="vm-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              {busyTool === "ctas" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {tk.ctas.length > 0 ? "Regenerate" : "Generate"}
            </button>
          </div>
          {tk.ctas.length > 0 && (
            <div className="space-y-2">
              {tk.ctas.map((cta, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2.5"
                >
                  <span className="text-sm text-slate-200 leading-snug">{cta}</span>
                  <CopyButton text={cta} label="Copy" className="px-2.5 py-1 shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. Video Description */}
      <div className="vm-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <AlignLeft className="h-4 w-4 text-emerald-400" />
              Video Description Generator
            </h2>
            <p className="text-xs text-slate-400">
              Concise description strictly grounded in the script without invented links or claims.
            </p>
          </div>
          <div className="flex gap-2">
            {tk.description && <CopyButton text={tk.description} label="Copy" />}
            <button
              type="button"
              disabled={busyTool !== null}
              onClick={() => runTool("description")}
              className="vm-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              {busyTool === "description" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {tk.description ? "Regenerate" : "Generate Description"}
            </button>
          </div>
        </div>
        {tk.description && (
          <div className="rounded-xl border border-slate-800 bg-[#070b18]/80 p-4 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
            {tk.description}
          </div>
        )}
      </div>

      {/* 5. Hashtags */}
      <div className="vm-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Hash className="h-4 w-4 text-cyan-400" />
              Hashtag Generator
            </h2>
            <p className="text-xs text-slate-400">
              Topic- and platform-relevant hashtags
              {tk.hashtags_platform ? ` (last generated for ${tk.hashtags_platform})` : ""}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={hashtagPlatform || active.platform}
              onChange={(e) => setHashtagPlatform(e.target.value as PlatformType)}
              className="vm-input px-3 py-1.5 text-xs"
              aria-label="Hashtag target platform"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p} className="bg-slate-900">
                  {p}
                </option>
              ))}
            </select>
            {tk.hashtags.length > 0 && (
              <CopyButton text={tk.hashtags.join(" ")} label="Copy All" />
            )}
            <button
              type="button"
              disabled={busyTool !== null}
              onClick={() => runTool("hashtags")}
              className="vm-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
            >
              {busyTool === "hashtags" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {tk.hashtags.length > 0 ? "Regenerate" : "Generate Hashtags"}
            </button>
          </div>
        </div>
        {tk.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tk.hashtags.map((tag, idx) => (
              <span
                key={idx}
                className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-200"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ToolkitPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading Creator Toolkit..." />}>
      <ToolkitContent />
    </Suspense>
  );
}
