export type PlatformType =
  | "YouTube Long-form"
  | "YouTube Shorts"
  | "Instagram Reels"
  | "TikTok";

export type CategoryType =
  | "Educational"
  | "Entertainment"
  | "Storytelling"
  | "Tutorial"
  | "Product Review"
  | "Technology"
  | "Commentary"
  | "Business"
  | "Motivation"
  | "Other";

export type CategoryKey =
  | "hook_strength"
  | "clarity"
  | "curiosity"
  | "audience_relevance"
  | "storytelling_flow"
  | "pacing"
  | "engagement"
  | "cta";

export interface AppSettings {
  ollama_base_url: string;
  ollama_model: string;
  ollama_timeout_seconds: number;
  ollama_temperature: number;
  ollama_num_ctx: number;
}

export interface OllamaModelInfo {
  name: string;
  size_bytes: number | null;
  modified_at: string | null;
}

export interface OllamaStatus {
  connected: boolean;
  base_url: string;
  configured_model: string;
  model_installed: boolean;
  installed_models: OllamaModelInfo[];
  message: string;
}

export interface DurationInfo {
  word_count: number;
  char_count: number;
  estimated_seconds: number;
  min_seconds: number;
  max_seconds: number;
  formatted: string;
  range_formatted: string;
  words_per_minute_baseline: number;
}

export interface ExtractResponse {
  filename: string;
  text: string;
  duration: DurationInfo;
}

export interface CategoryEvaluation {
  score: number;
  explanation: string;
  what_is_working: string;
  what_needs_improvement: string;
}

export interface HookEvaluation {
  original_hook: string;
  assessment: string;
  is_specific: boolean;
  creates_curiosity: boolean;
  relevant_to_topic: boolean;
}

export interface SectionAnalysis {
  original_passage: string;
  section_purpose: string;
  strengths: string;
  weaknesses: string;
  suggested_improvement: string;
  explanation: string;
}

export interface IssueRecommendation {
  original_passage: string;
  problem: string;
  explanation: string;
  impact_on_script: string;
  recommended_replacement: string;
  reason: string;
  issue_type: "objective" | "subjective";
  optional: boolean;
  priority: "high" | "medium" | "low";
}

export interface AIAnalysisPayload {
  script_summary: string;
  main_topic: string;
  target_audience_interpretation: string;
  uncertainty_notes: string[];
  hook_analysis: HookEvaluation;
  category_scores: Record<CategoryKey, CategoryEvaluation>;
  strengths: string[];
  weaknesses: string[];
  improvement_priorities: string[];
  section_analysis: SectionAnalysis[];
  recommendations: IssueRecommendation[];
}

export interface GeneratedHook {
  hook_type: string;
  hook_text: string;
  why_it_works: string;
  difference_from_original: string;
}

export interface HookLabResult {
  original_hook: string;
  original_hook_assessment: string;
  hooks: GeneratedHook[];
}

export interface ImprovementChange {
  area: string;
  description: string;
  reason: string;
}

export interface ImprovedScriptResult {
  improved_script: string;
  summary_of_changes: string;
  major_changes: ImprovementChange[];
  preserved_elements: string[];
  focus_areas_applied: string[];
}

export interface PlatformChange {
  dimension: string;
  change_made: string;
  why: string;
}

export interface PlatformOptimizationResult {
  platform: string;
  structure_recommendation: string;
  pacing_and_length_notes: string;
  optimized_script: string;
  platform_changes: PlatformChange[];
}

export interface CreatorToolkitData {
  titles: string[];
  thumbnail_texts: string[];
  ctas: string[];
  description: string | null;
  hashtags: string[];
  hashtags_platform: string | null;
}

export interface SavedAnalysisSummary {
  id: number;
  title: string;
  platform: PlatformType;
  category: CategoryType;
  target_audience: string;
  overall_score: number;
  word_count: number;
  estimated_duration: string;
  has_hooks: boolean;
  has_improved_script: boolean;
  model_used: string;
  created_at: string;
  updated_at: string;
}

export interface SavedAnalysisDetail {
  id: number;
  title: string;
  original_script: string;
  platform: PlatformType;
  category: CategoryType;
  target_audience: string;
  tone: string;
  notes: string;
  overall_score: number;
  duration: DurationInfo;
  model_used: string;
  analysis: AIAnalysisPayload;
  hooks: HookLabResult | null;
  improved_script: ImprovedScriptResult | null;
  platform_optimizations: Record<string, PlatformOptimizationResult>;
  creator_toolkit: CreatorToolkitData;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  total_scripts: number;
  average_score: number | null;
  highest_score: number | null;
  scripts_with_improved: number;
  scripts_with_hooks: number;
  recent_analyses: SavedAnalysisSummary[];
  platform_breakdown: Record<string, number>;
}
