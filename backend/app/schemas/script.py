"""Pydantic v2 schemas for API I/O and strict AI output validation."""

from __future__ import annotations

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


PlatformType = Literal[
    "YouTube Long-form",
    "YouTube Shorts",
    "Instagram Reels",
    "TikTok",
]

CategoryType = Literal[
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
]

HookType = Literal[
    "Curiosity-based",
    "Problem-based",
    "Benefit-based",
    "Storytelling-based",
    "Bold statement",
]

IssueKind = Literal["objective", "subjective"]
PriorityLevel = Literal["high", "medium", "low"]


# ---------------------------------------------------------------------------
# Settings & Health
# ---------------------------------------------------------------------------

class AppSettingsResponse(BaseModel):
    ollama_base_url: str
    ollama_model: str
    ollama_timeout_seconds: int
    ollama_temperature: float
    ollama_num_ctx: int


class AppSettingsUpdate(BaseModel):
    ollama_base_url: Optional[str] = Field(default=None, min_length=7, max_length=300)
    ollama_model: Optional[str] = Field(default=None, min_length=1, max_length=150)
    ollama_timeout_seconds: Optional[int] = Field(default=None, ge=15, le=600)
    ollama_temperature: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    ollama_num_ctx: Optional[int] = Field(default=None, ge=1024, le=32768)

    @field_validator("ollama_base_url")
    @classmethod
    def validate_url(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        cleaned = v.strip().rstrip("/")
        if not (cleaned.startswith("http://") or cleaned.startswith("https://")):
            raise ValueError("Ollama base URL must start with http:// or https://")
        return cleaned


class OllamaModelInfo(BaseModel):
    name: str
    size_bytes: Optional[int] = None
    modified_at: Optional[str] = None


class OllamaStatusResponse(BaseModel):
    connected: bool
    base_url: str
    configured_model: str
    model_installed: bool
    installed_models: List[OllamaModelInfo] = Field(default_factory=list)
    message: str


class DurationInfo(BaseModel):
    word_count: int
    char_count: int
    estimated_seconds: int
    min_seconds: int
    max_seconds: int
    formatted: str
    range_formatted: str
    words_per_minute_baseline: int


class ExtractResponse(BaseModel):
    filename: str
    text: str
    duration: DurationInfo


# ---------------------------------------------------------------------------
# AI Structured Analysis Output (validated against Ollama JSON)
# ---------------------------------------------------------------------------

class CategoryEvaluation(BaseModel):
    score: int = Field(ge=0, le=100)
    explanation: str = Field(min_length=1)
    what_is_working: str = Field(min_length=1)
    what_needs_improvement: str = Field(min_length=1)


class CategoryScores(BaseModel):
    hook_strength: CategoryEvaluation
    clarity: CategoryEvaluation
    curiosity: CategoryEvaluation
    audience_relevance: CategoryEvaluation
    storytelling_flow: CategoryEvaluation
    pacing: CategoryEvaluation
    engagement: CategoryEvaluation
    cta: CategoryEvaluation

    def as_int_dict(self) -> Dict[str, int]:
        return {
            "hook_strength": self.hook_strength.score,
            "clarity": self.clarity.score,
            "curiosity": self.curiosity.score,
            "audience_relevance": self.audience_relevance.score,
            "storytelling_flow": self.storytelling_flow.score,
            "pacing": self.pacing.score,
            "engagement": self.engagement.score,
            "cta": self.cta.score,
        }


class HookEvaluation(BaseModel):
    original_hook: str = Field(default="")
    assessment: str = Field(min_length=1)
    is_specific: bool = True
    creates_curiosity: bool = False
    relevant_to_topic: bool = True


class SectionAnalysis(BaseModel):
    original_passage: str = Field(min_length=1)
    section_purpose: str = Field(min_length=1)
    strengths: str = Field(min_length=1)
    weaknesses: str = Field(default="None noted.")
    suggested_improvement: str = Field(default="No change needed.")
    explanation: str = Field(min_length=1)


class IssueRecommendation(BaseModel):
    original_passage: str = Field(min_length=1)
    problem: str = Field(min_length=1)
    explanation: str = Field(min_length=1)
    impact_on_script: str = Field(default="")
    recommended_replacement: str = Field(min_length=1)
    reason: str = Field(min_length=1)
    issue_type: IssueKind = "objective"
    optional: bool = False
    priority: PriorityLevel = "medium"


class AIAnalysisPayload(BaseModel):
    script_summary: str = Field(min_length=1)
    main_topic: str = Field(min_length=1)
    target_audience_interpretation: str = Field(min_length=1)
    uncertainty_notes: List[str] = Field(default_factory=list)
    hook_analysis: HookEvaluation
    category_scores: CategoryScores
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)
    improvement_priorities: List[str] = Field(default_factory=list)
    section_analysis: List[SectionAnalysis] = Field(default_factory=list)
    recommendations: List[IssueRecommendation] = Field(default_factory=list)

    @field_validator("uncertainty_notes", "strengths", "weaknesses", "improvement_priorities", mode="before")
    @classmethod
    def coerce_str_list(cls, v):
        if v is None:
            return []
        if isinstance(v, str):
            return [v.strip()] if v.strip() else []
        if isinstance(v, list):
            return [str(item).strip() for item in v if str(item).strip()]
        return []


# ---------------------------------------------------------------------------
# Hook Laboratory
# ---------------------------------------------------------------------------

class GeneratedHook(BaseModel):
    hook_type: str = Field(min_length=1)
    hook_text: str = Field(min_length=1)
    why_it_works: str = Field(min_length=1)
    difference_from_original: str = Field(min_length=1)


class HookLabResult(BaseModel):
    original_hook: str = Field(default="")
    original_hook_assessment: str = Field(min_length=1)
    hooks: List[GeneratedHook] = Field(min_length=1, max_length=6)


# ---------------------------------------------------------------------------
# Script Improvement Studio
# ---------------------------------------------------------------------------

class ImprovementChange(BaseModel):
    area: str = Field(min_length=1)
    description: str = Field(min_length=1)
    reason: str = Field(min_length=1)


class ImprovedScriptResult(BaseModel):
    improved_script: str = Field(min_length=1)
    summary_of_changes: str = Field(min_length=1)
    major_changes: List[ImprovementChange] = Field(default_factory=list)
    preserved_elements: List[str] = Field(default_factory=list)
    focus_areas_applied: List[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Platform Optimization
# ---------------------------------------------------------------------------

class PlatformChange(BaseModel):
    dimension: str = Field(min_length=1)
    change_made: str = Field(min_length=1)
    why: str = Field(min_length=1)


class PlatformOptimizationResult(BaseModel):
    platform: str
    structure_recommendation: str = Field(min_length=1)
    pacing_and_length_notes: str = Field(min_length=1)
    optimized_script: str = Field(min_length=1)
    platform_changes: List[PlatformChange] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Creator Toolkit
# ---------------------------------------------------------------------------

class TitlesResult(BaseModel):
    titles: List[str] = Field(min_length=1)


class ThumbnailsResult(BaseModel):
    thumbnail_texts: List[str] = Field(min_length=1)


class CTAsResult(BaseModel):
    ctas: List[str] = Field(min_length=1)


class DescriptionResult(BaseModel):
    description: str = Field(min_length=1)


class HashtagsResult(BaseModel):
    hashtags: List[str] = Field(min_length=1)


class CreatorToolkitData(BaseModel):
    titles: List[str] = Field(default_factory=list)
    thumbnail_texts: List[str] = Field(default_factory=list)
    ctas: List[str] = Field(default_factory=list)
    description: Optional[str] = None
    hashtags: List[str] = Field(default_factory=list)
    hashtags_platform: Optional[str] = None


# ---------------------------------------------------------------------------
# Analysis API Requests & Responses
# ---------------------------------------------------------------------------

class CreateAnalysisRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    script: str = Field(min_length=1)
    platform: PlatformType
    category: CategoryType
    target_audience: str = Field(default="", max_length=500)
    tone: str = Field(default="", max_length=200)

    @field_validator("title", "script", "target_audience", "tone")
    @classmethod
    def strip_text(cls, v: str) -> str:
        return v.strip()


class UpdateAnalysisRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    target_audience: Optional[str] = Field(default=None, max_length=500)
    tone: Optional[str] = Field(default=None, max_length=200)
    improved_script_text: Optional[str] = Field(default=None, min_length=1)
    notes: Optional[str] = Field(default=None, max_length=2000)


class ImproveScriptRequest(BaseModel):
    focus_areas: List[str] = Field(
        default_factory=lambda: [
            "Hook",
            "Clarity",
            "Storytelling",
            "Pacing",
            "Transitions",
            "Engagement",
            "Ending",
            "CTA",
        ]
    )


class PlatformOptimizeRequest(BaseModel):
    platform: PlatformType
    intended_duration_note: str = Field(default="", max_length=200)


class ToolkitPlatformRequest(BaseModel):
    platform: Optional[PlatformType] = None


class SavedAnalysisSummary(BaseModel):
    id: int
    title: str
    platform: str
    category: str
    target_audience: str
    overall_score: int
    word_count: int
    estimated_duration: str
    has_hooks: bool
    has_improved_script: bool
    model_used: str
    created_at: str
    updated_at: str


class SavedAnalysisDetail(BaseModel):
    id: int
    title: str
    original_script: str
    platform: str
    category: str
    target_audience: str
    tone: str
    notes: str
    overall_score: int
    duration: DurationInfo
    model_used: str
    analysis: AIAnalysisPayload
    hooks: Optional[HookLabResult] = None
    improved_script: Optional[ImprovedScriptResult] = None
    platform_optimizations: Dict[str, PlatformOptimizationResult] = Field(default_factory=dict)
    creator_toolkit: CreatorToolkitData = Field(default_factory=CreatorToolkitData)
    created_at: str
    updated_at: str


class DashboardStatsResponse(BaseModel):
    total_scripts: int
    average_score: Optional[float]
    highest_score: Optional[int]
    scripts_with_improved: int
    scripts_with_hooks: int
    recent_analyses: List[SavedAnalysisSummary]
    platform_breakdown: Dict[str, int]
