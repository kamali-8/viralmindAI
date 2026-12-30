"""SQLite persistence layer for VIRALMIND AI."""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from app.core.config import get_settings
from app.core.exceptions import DatabaseError, NotFoundError
from app.schemas.script import (
    AIAnalysisPayload,
    AppSettingsResponse,
    CreatorToolkitData,
    DashboardStatsResponse,
    DurationInfo,
    HookLabResult,
    ImprovedScriptResult,
    PlatformOptimizationResult,
    SavedAnalysisDetail,
    SavedAnalysisSummary,
)
from app.utils.scoring import estimate_speaking_duration


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_db_path() -> Path:
    return get_settings().resolved_db_path


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    db_path = _get_db_path()
    try:
        conn = sqlite3.connect(str(db_path), timeout=15)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
    except sqlite3.Error as exc:
        raise DatabaseError(f"Failed to connect to SQLite database: {exc}") from exc

    try:
        yield conn
        conn.commit()
    except sqlite3.Error as exc:
        conn.rollback()
        raise DatabaseError(f"Database operation failed: {exc}") from exc
    finally:
        conn.close()


def init_db() -> None:
    """Create database tables if they do not already exist."""
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS analyses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                original_script TEXT NOT NULL,
                platform TEXT NOT NULL,
                category TEXT NOT NULL,
                target_audience TEXT NOT NULL DEFAULT '',
                tone TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT '',
                overall_score INTEGER NOT NULL,
                word_count INTEGER NOT NULL,
                model_used TEXT NOT NULL,
                analysis_json TEXT NOT NULL,
                hooks_json TEXT,
                improved_script_json TEXT,
                platform_optimizations_json TEXT NOT NULL DEFAULT '{}',
                creator_toolkit_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses (created_at DESC)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_analyses_platform ON analyses (platform)"
        )


def check_db_health() -> bool:
    try:
        with get_connection() as conn:
            conn.execute("SELECT 1").fetchone()
        return True
    except DatabaseError:
        return False


# ---------------------------------------------------------------------------
# Runtime Settings (persisted in SQLite, falling back to env config)
# ---------------------------------------------------------------------------

def get_runtime_settings() -> AppSettingsResponse:
    env = get_settings()
    stored: Dict[str, str] = {}
    with get_connection() as conn:
        rows = conn.execute("SELECT key, value FROM app_settings").fetchall()
        for row in rows:
            stored[row["key"]] = row["value"]

    return AppSettingsResponse(
        ollama_base_url=stored.get("ollama_base_url", env.ollama_base_url).rstrip("/"),
        ollama_model=stored.get("ollama_model", env.ollama_model),
        ollama_timeout_seconds=int(
            stored.get("ollama_timeout_seconds", str(env.ollama_timeout_seconds))
        ),
        ollama_temperature=float(
            stored.get("ollama_temperature", str(env.ollama_temperature))
        ),
        ollama_num_ctx=int(stored.get("ollama_num_ctx", str(env.ollama_num_ctx))),
    )


def save_runtime_settings(updates: Dict[str, Any]) -> AppSettingsResponse:
    now = _utc_now_iso()
    with get_connection() as conn:
        for key, value in updates.items():
            if value is None:
                continue
            conn.execute(
                """
                INSERT INTO app_settings (key, value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                """,
                (key, str(value), now),
            )
    return get_runtime_settings()


# ---------------------------------------------------------------------------
# Analyses CRUD
# ---------------------------------------------------------------------------

def _row_to_summary(row: sqlite3.Row) -> SavedAnalysisSummary:
    duration = estimate_speaking_duration(row["original_script"])
    return SavedAnalysisSummary(
        id=row["id"],
        title=row["title"],
        platform=row["platform"],
        category=row["category"],
        target_audience=row["target_audience"],
        overall_score=row["overall_score"],
        word_count=row["word_count"],
        estimated_duration=str(duration["formatted"]),
        has_hooks=bool(row["hooks_json"]),
        has_improved_script=bool(row["improved_script_json"]),
        model_used=row["model_used"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def _row_to_detail(row: sqlite3.Row) -> SavedAnalysisDetail:
    duration_dict = estimate_speaking_duration(row["original_script"])
    analysis = AIAnalysisPayload.model_validate_json(row["analysis_json"])
    hooks = HookLabResult.model_validate_json(row["hooks_json"]) if row["hooks_json"] else None
    improved = (
        ImprovedScriptResult.model_validate_json(row["improved_script_json"])
        if row["improved_script_json"]
        else None
    )

    raw_platforms = json.loads(row["platform_optimizations_json"] or "{}")
    platform_opts: Dict[str, PlatformOptimizationResult] = {}
    for plat_name, plat_data in raw_platforms.items():
        try:
            platform_opts[plat_name] = PlatformOptimizationResult.model_validate(plat_data)
        except Exception:
            continue

    raw_toolkit = json.loads(row["creator_toolkit_json"] or "{}")
    creator_toolkit = CreatorToolkitData.model_validate(raw_toolkit)

    return SavedAnalysisDetail(
        id=row["id"],
        title=row["title"],
        original_script=row["original_script"],
        platform=row["platform"],
        category=row["category"],
        target_audience=row["target_audience"],
        tone=row["tone"],
        notes=row["notes"] or "",
        overall_score=row["overall_score"],
        duration=DurationInfo(**duration_dict),
        model_used=row["model_used"],
        analysis=analysis,
        hooks=hooks,
        improved_script=improved,
        platform_optimizations=platform_opts,
        creator_toolkit=creator_toolkit,
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def create_analysis_record(
    *,
    title: str,
    original_script: str,
    platform: str,
    category: str,
    target_audience: str,
    tone: str,
    overall_score: int,
    word_count: int,
    model_used: str,
    analysis: AIAnalysisPayload,
) -> SavedAnalysisDetail:
    now = _utc_now_iso()
    with get_connection() as conn:
        # Keep only the latest report; do not store previous report history.
        conn.execute("DELETE FROM analyses")
        cursor = conn.execute(
            """
            INSERT INTO analyses (
                title, original_script, platform, category, target_audience, tone,
                notes, overall_score, word_count, model_used, analysis_json,
                platform_optimizations_json, creator_toolkit_json, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, '{}', '{}', ?, ?)
            """,
            (
                title,
                original_script,
                platform,
                category,
                target_audience,
                tone,
                overall_score,
                word_count,
                model_used,
                analysis.model_dump_json(),
                now,
                now,
            ),
        )
        new_id = cursor.lastrowid
        row = conn.execute("SELECT * FROM analyses WHERE id = ?", (new_id,)).fetchone()
    return _row_to_detail(row)


def list_analyses(search: str = "", platform: str = "") -> List[SavedAnalysisSummary]:
    clauses: List[str] = []
    params: List[Any] = []

    if search.strip():
        like = f"%{search.strip()}%"
        clauses.append("(title LIKE ? OR original_script LIKE ? OR category LIKE ? OR target_audience LIKE ?)")
        params.extend([like, like, like, like])

    if platform.strip():
        clauses.append("platform = ?")
        params.append(platform.strip())

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    sql = f"SELECT * FROM analyses {where_sql} ORDER BY created_at DESC"

    with get_connection() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_row_to_summary(row) for row in rows]


def get_analysis_by_id(analysis_id: int) -> SavedAnalysisDetail:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM analyses WHERE id = ?", (analysis_id,)).fetchone()
    if not row:
        raise NotFoundError(f"Analysis with ID {analysis_id} was not found.")
    return _row_to_detail(row)


def update_analysis_metadata(
    analysis_id: int,
    *,
    title: Optional[str] = None,
    target_audience: Optional[str] = None,
    tone: Optional[str] = None,
    notes: Optional[str] = None,
    improved_script_text: Optional[str] = None,
) -> SavedAnalysisDetail:
    existing = get_analysis_by_id(analysis_id)
    now = _utc_now_iso()

    new_title = title.strip() if title is not None else existing.title
    new_audience = target_audience.strip() if target_audience is not None else existing.target_audience
    new_tone = tone.strip() if tone is not None else existing.tone
    new_notes = notes.strip() if notes is not None else existing.notes

    new_improved_json: Optional[str] = (
        existing.improved_script.model_dump_json() if existing.improved_script else None
    )
    if improved_script_text is not None:
        if existing.improved_script:
            updated_improved = existing.improved_script.model_copy(
                update={"improved_script": improved_script_text.strip()}
            )
        else:
            updated_improved = ImprovedScriptResult(
                improved_script=improved_script_text.strip(),
                summary_of_changes="Manually saved improved script version.",
                major_changes=[],
                preserved_elements=[],
                focus_areas_applied=[],
            )
        new_improved_json = updated_improved.model_dump_json()

    with get_connection() as conn:
        conn.execute(
            """
            UPDATE analyses
            SET title = ?, target_audience = ?, tone = ?, notes = ?,
                improved_script_json = ?, updated_at = ?
            WHERE id = ?
            """,
            (new_title, new_audience, new_tone, new_notes, new_improved_json, now, analysis_id),
        )
    return get_analysis_by_id(analysis_id)


def save_hooks(analysis_id: int, hooks: HookLabResult) -> SavedAnalysisDetail:
    get_analysis_by_id(analysis_id)
    with get_connection() as conn:
        conn.execute(
            "UPDATE analyses SET hooks_json = ?, updated_at = ? WHERE id = ?",
            (hooks.model_dump_json(), _utc_now_iso(), analysis_id),
        )
    return get_analysis_by_id(analysis_id)


def save_improved_script(analysis_id: int, improved: ImprovedScriptResult) -> SavedAnalysisDetail:
    get_analysis_by_id(analysis_id)
    with get_connection() as conn:
        conn.execute(
            "UPDATE analyses SET improved_script_json = ?, updated_at = ? WHERE id = ?",
            (improved.model_dump_json(), _utc_now_iso(), analysis_id),
        )
    return get_analysis_by_id(analysis_id)


def save_platform_optimization(
    analysis_id: int, result: PlatformOptimizationResult
) -> SavedAnalysisDetail:
    existing = get_analysis_by_id(analysis_id)
    opts = {k: v.model_dump() for k, v in existing.platform_optimizations.items()}
    opts[result.platform] = result.model_dump()
    with get_connection() as conn:
        conn.execute(
            "UPDATE analyses SET platform_optimizations_json = ?, updated_at = ? WHERE id = ?",
            (json.dumps(opts), _utc_now_iso(), analysis_id),
        )
    return get_analysis_by_id(analysis_id)


def save_creator_toolkit(analysis_id: int, toolkit: CreatorToolkitData) -> SavedAnalysisDetail:
    get_analysis_by_id(analysis_id)
    with get_connection() as conn:
        conn.execute(
            "UPDATE analyses SET creator_toolkit_json = ?, updated_at = ? WHERE id = ?",
            (toolkit.model_dump_json(), _utc_now_iso(), analysis_id),
        )
    return get_analysis_by_id(analysis_id)


def delete_analysis(analysis_id: int) -> None:
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM analyses WHERE id = ?", (analysis_id,))
        if cursor.rowcount == 0:
            raise NotFoundError(f"Analysis with ID {analysis_id} was not found.")


def get_dashboard_stats() -> DashboardStatsResponse:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM analyses ORDER BY created_at DESC"
        ).fetchall()

    total = len(rows)
    if total == 0:
        return DashboardStatsResponse(
            total_scripts=0,
            average_score=None,
            highest_score=None,
            scripts_with_improved=0,
            scripts_with_hooks=0,
            recent_analyses=[],
            platform_breakdown={},
        )

    scores = [int(r["overall_score"]) for r in rows]
    avg_score = round(sum(scores) / total, 1)
    highest_score = max(scores)
    with_improved = sum(1 for r in rows if r["improved_script_json"])
    with_hooks = sum(1 for r in rows if r["hooks_json"])

    breakdown: Dict[str, int] = {}
    for r in rows:
        plat = r["platform"]
        breakdown[plat] = breakdown.get(plat, 0) + 1

    recent = [_row_to_summary(r) for r in rows[:6]]
    return DashboardStatsResponse(
        total_scripts=total,
        average_score=avg_score,
        highest_score=highest_score,
        scripts_with_improved=with_improved,
        scripts_with_hooks=with_hooks,
        recent_analyses=recent,
        platform_breakdown=breakdown,
    )
