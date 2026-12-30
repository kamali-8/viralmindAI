import type { CategoryKey, CategoryType, PlatformType } from "@/types";

export const PLATFORMS: PlatformType[] = [
  "YouTube Long-form",
  "YouTube Shorts",
  "Instagram Reels",
  "TikTok",
];

export const CATEGORIES: CategoryType[] = [
  "Educational",
  "Entertainment",
  "Storytelling",
  "Tutorial",
  "Product Review",
  "Technology",
  "Commentary",
  "Business",
  "Motivation",
  "Other",
];

export const IMPROVEMENT_FOCUS_AREAS = [
  "Hook",
  "Clarity",
  "Storytelling",
  "Pacing",
  "Transitions",
  "Engagement",
  "Ending",
  "CTA",
];

export const CATEGORY_META: Array<{
  key: CategoryKey;
  label: string;
  weight: number;
}> = [
  { key: "hook_strength", label: "Hook Strength", weight: 20 },
  { key: "clarity", label: "Clarity", weight: 15 },
  { key: "curiosity", label: "Curiosity", weight: 15 },
  { key: "audience_relevance", label: "Audience Relevance", weight: 15 },
  { key: "storytelling_flow", label: "Storytelling & Flow", weight: 10 },
  { key: "pacing", label: "Pacing", weight: 10 },
  { key: "engagement", label: "Engagement", weight: 10 },
  { key: "cta", label: "Call to Action (CTA)", weight: 5 },
];

export const PLATFORM_DESCRIPTIONS: Record<PlatformType, string> = {
  "YouTube Long-form":
    "Deeper explanations, clear chapter signposting, narrative payoff, and natural end-screen CTAs.",
  "YouTube Shorts":
    "Immediate opening relevance, tight punchy sentences, brisk momentum, and a clean ending or loop.",
  "Instagram Reels":
    "Conversational phrasing, relatable rhythm, save-worthy insights, and natural share/save CTAs.",
  TikTok:
    "Skip formal greetings, lead straight into tension or value, crisp beat changes, and casual comment prompts.",
};

export function estimateClientDuration(text: string) {
  const words = (text.match(/\b[\w']+\b/g) || []).length;
  const chars = text.length;
  if (words === 0) {
    return { wordCount: 0, charCount: chars, formatted: "0s", rangeFormatted: "0s" };
  }
  const fmt = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    if (mins === 0) return `${rem}s`;
    if (rem === 0) return `${mins}m`;
    return `${mins}m ${rem}s`;
  };
  const est = Math.max(1, Math.round((words / 150) * 60));
  const minS = Math.max(1, Math.floor((words / 165) * 60));
  const maxS = Math.max(1, Math.ceil((words / 130) * 60));
  return {
    wordCount: words,
    charCount: chars,
    formatted: fmt(est),
    rangeFormatted: `${fmt(minS)} - ${fmt(maxS)}`,
  };
}

export function formatRelativeDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function scoreColorClasses(score: number) {
  if (score >= 80) {
    return { text: "text-emerald-400", bg: "bg-emerald-500", badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
  }
  if (score >= 60) {
    return { text: "text-blue-400", bg: "bg-blue-500", badge: "bg-blue-500/15 text-blue-300 border-blue-500/30" };
  }
  if (score >= 40) {
    return { text: "text-amber-400", bg: "bg-amber-500", badge: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
  }
  return { text: "text-rose-400", bg: "bg-rose-500", badge: "bg-rose-500/15 text-rose-300 border-rose-500/30" };
}
