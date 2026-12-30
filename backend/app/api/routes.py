"""FastAPI routes for VIRALMIND AI."""

from __future__ import annotations

import re
from typing import List, Optional

from fastapi import APIRouter, File, Query, UploadFile
from fastapi.responses import PlainTextResponse

from app.core.config import get_settings
from app.core.exceptions import ViralMindError
from app.database import db
from app.schemas.script import (
    AppSettingsResponse,
    AppSettingsUpdate,
    CreateAnalysisRequest,
    CTAsResult,
    DashboardStatsResponse,
    DescriptionResult,
    DurationInfo,
    ExtractResponse,
    HashtagsResult,
    HookLabResult,
    ImprovedScriptResult,
    ImproveScriptRequest,
    OllamaStatusResponse,
    PlatformOptimizationResult,
    PlatformOptimizeRequest,
    SavedAnalysisDetail,
    SavedAnalysisSummary,
    ThumbnailsResult,
    TitlesResult,
    ToolkitPlatformRequest,
    UpdateAnalysisRequest,
)
from app.services import ai_service
from app.utils.document_parser import extract_script_text
from app.utils.scoring import (
    CATEGORY_LABELS,
    CATEGORY_WEIGHTS,
    compute_weighted_overall_score,
    count_words,
    estimate_speaking_duration,
)

router = APIRouter(prefix="/api")


def _safe_download_stem(title: str) -> str:
    stem = re.sub(r"[^A-Za-z0-9_-]+", "_", title.strip()).strip("_")
    return stem[:60] or "viralmind_script"


# ---------------------------------------------------------------------------
# Health, Ollama & Settings
# ---------------------------------------------------------------------------

@router.get("/health")
async def health_check():
    db_ok = db.check_db_health()
    return {
        "status": "ok" if db_ok else "degraded",
        "database_connected": db_ok,
    }


@router.get("/ollama/status", response_model=OllamaStatusResponse)
async def ollama_status(
    base_url: Optional[str] = Query(default=None),
    model: Optional[str] = Query(default=None),
):
    return await ai_service.check_ollama_status(base_url=base_url, model_name=model)


@router.get("/settings", response_model=AppSettingsResponse)
async def get_settings_endpoint():
    return db.get_runtime_settings()


@router.put("/settings", response_model=AppSettingsResponse)
async def update_settings_endpoint(payload: AppSettingsUpdate):
    return db.save_runtime_settings(payload.model_dump(exclude_none=True))


@router.get("/dashboard/stats", response_model=DashboardStatsResponse)
async def dashboard_stats():
    return db.get_dashboard_stats()


# ---------------------------------------------------------------------------
# Document Extraction
# ---------------------------------------------------------------------------

@router.post("/extract", response_model=ExtractResponse)
async def extract_document(file: UploadFile = File(...)):
    cfg = get_settings()
    content = await file.read()
    text, safe_name = extract_script_text(
        filename=file.filename or "script.txt",
        content=content,
        max_bytes=cfg.max_upload_bytes,
        max_chars=cfg.max_script_chars,
    )
    duration = DurationInfo(**estimate_speaking_duration(text))
    return ExtractResponse(filename=safe_name, text=text, duration=duration)


# ---------------------------------------------------------------------------
# Analyses CRUD & Core Analysis
# ---------------------------------------------------------------------------

@router.post("/analyses", response_model=SavedAnalysisDetail)
async def create_analysis(payload: CreateAnalysisRequest):
    cfg = get_settings()
    if not payload.script.strip():
        raise ViralMindError("Script content cannot be empty.", status_code=400, code="empty_script")
    if len(payload.script) > cfg.max_script_chars:
        raise ViralMindError(
            f"Script exceeds the maximum length of {cfg.max_script_chars:,} characters.",
            status_code=413,
            code="script_too_large",
        )

    ai_result, model_used = await ai_service.analyze_script(
        title=payload.title,
        platform=payload.platform,
        category=payload.category,
        target_audience=payload.target_audience,
        tone=payload.tone,
        script=payload.script,
    )

    # Always compute overall score deterministically from weighted category scores.
    overall_score = compute_weighted_overall_score(ai_result.category_scores.as_int_dict())
    word_count = count_words(payload.script)

    return db.create_analysis_record(
        title=payload.title,
        original_script=payload.script,
        platform=payload.platform,
        category=payload.category,
        target_audience=payload.target_audience,
        tone=payload.tone,
        overall_score=overall_score,
        word_count=word_count,
        model_used=model_used,
        analysis=ai_result,
    )


@router.get("/analyses", response_model=List[SavedAnalysisSummary])
async def list_analyses_endpoint(
    search: str = Query(default=""),
    platform: str = Query(default=""),
):
    return db.list_analyses(search=search, platform=platform)


@router.get("/analyses/{analysis_id}", response_model=SavedAnalysisDetail)
async def get_analysis_endpoint(analysis_id: int):
    return db.get_analysis_by_id(analysis_id)


@router.patch("/analyses/{analysis_id}", response_model=SavedAnalysisDetail)
async def update_analysis_endpoint(analysis_id: int, payload: UpdateAnalysisRequest):
    return db.update_analysis_metadata(
        analysis_id,
        title=payload.title,
        target_audience=payload.target_audience,
        tone=payload.tone,
        notes=payload.notes,
        improved_script_text=payload.improved_script_text,
    )


@router.delete("/analyses/{analysis_id}")
async def delete_analysis_endpoint(analysis_id: int):
    db.delete_analysis(analysis_id)
    return {"deleted": True, "id": analysis_id}


# ---------------------------------------------------------------------------
# Hook Laboratory
# ---------------------------------------------------------------------------

@router.post("/analyses/{analysis_id}/hooks", response_model=HookLabResult)
async def generate_hooks_endpoint(analysis_id: int):
    record = db.get_analysis_by_id(analysis_id)
    result = await ai_service.generate_hooks(
        title=record.title,
        platform=record.platform,
        category=record.category,
        target_audience=record.target_audience,
        script=record.original_script,
    )
    db.save_hooks(analysis_id, result)
    return result


# ---------------------------------------------------------------------------
# Script Improvement Studio
# ---------------------------------------------------------------------------

@router.post("/analyses/{analysis_id}/improve", response_model=ImprovedScriptResult)
async def improve_script_endpoint(analysis_id: int, payload: ImproveScriptRequest):
    record = db.get_analysis_by_id(analysis_id)
    rec_lines = [
        f"- {r.problem} (Replace: '{r.original_passage[:120]}')"
        for r in record.analysis.recommendations[:6]
    ]
    result = await ai_service.improve_script(
        title=record.title,
        platform=record.platform,
        category=record.category,
        target_audience=record.target_audience,
        tone=record.tone,
        script=record.original_script,
        focus_areas=payload.focus_areas,
        recommendations_summary="\n".join(rec_lines),
    )
    db.save_improved_script(analysis_id, result)
    return result


# ---------------------------------------------------------------------------
# Platform Optimization
# ---------------------------------------------------------------------------

@router.post("/analyses/{analysis_id}/platform", response_model=PlatformOptimizationResult)
async def platform_optimize_endpoint(analysis_id: int, payload: PlatformOptimizeRequest):
    record = db.get_analysis_by_id(analysis_id)
    result = await ai_service.optimize_for_platform(
        title=record.title,
        original_platform=record.platform,
        target_platform=payload.platform,
        category=record.category,
        target_audience=record.target_audience,
        intended_duration_note=payload.intended_duration_note,
        script=record.original_script,
    )
    db.save_platform_optimization(analysis_id, result)
    return result


# ---------------------------------------------------------------------------
# Creator Toolkit Endpoints
# ---------------------------------------------------------------------------

@router.post("/analyses/{analysis_id}/toolkit/titles", response_model=TitlesResult)
async def generate_titles_endpoint(analysis_id: int):
    record = db.get_analysis_by_id(analysis_id)
    result: TitlesResult = await ai_service.generate_toolkit_item(
        kind="titles",
        title=record.title,
        platform=record.platform,
        category=record.category,
        target_audience=record.target_audience,
        script=record.original_script,
    )  # type: ignore[assignment]
    toolkit = record.creator_toolkit.model_copy(update={"titles": result.titles})
    db.save_creator_toolkit(analysis_id, toolkit)
    return result


@router.post("/analyses/{analysis_id}/toolkit/thumbnails", response_model=ThumbnailsResult)
async def generate_thumbnails_endpoint(analysis_id: int):
    record = db.get_analysis_by_id(analysis_id)
    result: ThumbnailsResult = await ai_service.generate_toolkit_item(
        kind="thumbnails",
        title=record.title,
        platform=record.platform,
        category=record.category,
        target_audience=record.target_audience,
        script=record.original_script,
    )  # type: ignore[assignment]
    toolkit = record.creator_toolkit.model_copy(update={"thumbnail_texts": result.thumbnail_texts})
    db.save_creator_toolkit(analysis_id, toolkit)
    return result


@router.post("/analyses/{analysis_id}/toolkit/ctas", response_model=CTAsResult)
async def generate_ctas_endpoint(analysis_id: int):
    record = db.get_analysis_by_id(analysis_id)
    result: CTAsResult = await ai_service.generate_toolkit_item(
        kind="ctas",
        title=record.title,
        platform=record.platform,
        category=record.category,
        target_audience=record.target_audience,
        script=record.original_script,
    )  # type: ignore[assignment]
    toolkit = record.creator_toolkit.model_copy(update={"ctas": result.ctas})
    db.save_creator_toolkit(analysis_id, toolkit)
    return result


@router.post("/analyses/{analysis_id}/toolkit/description", response_model=DescriptionResult)
async def generate_description_endpoint(analysis_id: int):
    record = db.get_analysis_by_id(analysis_id)
    result: DescriptionResult = await ai_service.generate_toolkit_item(
        kind="description",
        title=record.title,
        platform=record.platform,
        category=record.category,
        target_audience=record.target_audience,
        script=record.original_script,
    )  # type: ignore[assignment]
    toolkit = record.creator_toolkit.model_copy(update={"description": result.description})
    db.save_creator_toolkit(analysis_id, toolkit)
    return result


@router.post("/analyses/{analysis_id}/toolkit/hashtags", response_model=HashtagsResult)
async def generate_hashtags_endpoint(
    analysis_id: int,
    payload: Optional[ToolkitPlatformRequest] = None,
):
    record = db.get_analysis_by_id(analysis_id)
    target_platform = payload.platform if payload and payload.platform else record.platform
    result: HashtagsResult = await ai_service.generate_toolkit_item(
        kind="hashtags",
        title=record.title,
        platform=target_platform,
        category=record.category,
        target_audience=record.target_audience,
        script=record.original_script,
    )  # type: ignore[assignment]
    cleaned = [tag if tag.startswith("#") else f"#{tag.lstrip('#')}" for tag in result.hashtags]
    toolkit = record.creator_toolkit.model_copy(
        update={"hashtags": cleaned, "hashtags_platform": target_platform}
    )
    db.save_creator_toolkit(analysis_id, toolkit)
    return HashtagsResult(hashtags=cleaned)


# ---------------------------------------------------------------------------
# TXT Exports
# ---------------------------------------------------------------------------

@router.get("/analyses/{analysis_id}/export/improved", response_class=PlainTextResponse)
async def export_improved_script(analysis_id: int):
    record = db.get_analysis_by_id(analysis_id)
    if not record.improved_script:
        raise ViralMindError(
            "No improved script has been generated yet for this analysis.",
            status_code=404,
            code="missing_improved_script",
        )
    filename = f"{_safe_download_stem(record.title)}_improved.txt"
    return PlainTextResponse(
        content=record.improved_script.improved_script,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/analyses/{analysis_id}/export/report", response_class=PlainTextResponse)
async def export_full_report(analysis_id: int):
    record = db.get_analysis_by_id(analysis_id)
    lines: List[str] = [
        f"VIRALMIND AI - WRITTEN SCRIPT ANALYSIS REPORT",
        f"Title: {record.title}",
        f"Platform: {record.platform} | Category: {record.category}",
        f"Target Audience: {record.target_audience or 'Not specified'}",
        f"Estimated Speaking Duration: {record.duration.formatted} ({record.duration.range_formatted}, {record.duration.word_count} words)",
        f"Model Used: {record.model_used}",
        f"Overall Content Quality Score: {record.overall_score}/100 (written script quality, not viral probability)",
        "",
        "SUMMARY",
        record.analysis.script_summary,
        "",
        "CATEGORY SCORES",
    ]
    cat_dict = record.analysis.category_scores.model_dump()
    for key, weight in CATEGORY_WEIGHTS.items():
        ev = cat_dict[key]
        lines.append(
            f"- {CATEGORY_LABELS[key]} ({int(weight * 100)}%): {ev['score']}/100 — {ev['explanation']}"
        )

    if record.analysis.strengths:
        lines.extend(["", "STRENGTHS", *[f"- {s}" for s in record.analysis.strengths]])
    if record.analysis.weaknesses:
        lines.extend(["", "WEAKNESSES", *[f"- {w}" for w in record.analysis.weaknesses]])
    if record.analysis.improvement_priorities:
        lines.extend(
            ["", "PRIORITY IMPROVEMENTS", *[f"{i+1}. {p}" for i, p in enumerate(record.analysis.improvement_priorities)]]
        )
    if record.analysis.recommendations:
        lines.extend(["", "SPECIFIC RECOMMENDATIONS"])
        for idx, rec in enumerate(record.analysis.recommendations, start=1):
            lines.extend(
                [
                    f"{idx}. [{rec.priority.upper()} | {rec.issue_type}{' | optional' if rec.optional else ''}]",
                    f'   Original: "{rec.original_passage}"',
                    f"   Problem: {rec.problem}",
                    f"   Replacement: {rec.recommended_replacement}",
                    f"   Reason: {rec.reason}",
                ]
            )
    if record.hooks:
        lines.extend(["", "HOOK LABORATORY"])
        for h in record.hooks.hooks:
            lines.extend([f"- [{h.hook_type}] {h.hook_text}", f"  Why: {h.why_it_works}"])
    if record.improved_script:
        lines.extend(["", "IMPROVED SCRIPT", record.improved_script.improved_script])

    filename = f"{_safe_download_stem(record.title)}_report.txt"
    return PlainTextResponse(
        content="\n".join(lines),
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
