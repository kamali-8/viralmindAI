"""Single reusable Ollama AI service with strict Pydantic validation and controlled retry."""

from __future__ import annotations

import json
import re
import time
from typing import Any, List, Optional, Tuple, Type, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from app.core.exceptions import (
    AIOutputError,
    AITimeoutError,
    ModelNotInstalledError,
    OllamaUnavailableError,
)
from app.database.db import get_runtime_settings
from app.prompts.templates import (
    ANALYSIS_SYSTEM_PROMPT,
    HOOKS_SYSTEM_PROMPT,
    IMPROVE_SYSTEM_PROMPT,
    PLATFORM_SYSTEM_PROMPT,
    TOOLKIT_SYSTEM_PROMPTS,
    build_analysis_user_prompt,
    build_hooks_user_prompt,
    build_improve_user_prompt,
    build_platform_user_prompt,
    build_repair_prompt,
    build_toolkit_user_prompt,
)
from app.schemas.script import (
    AIAnalysisPayload,
    CTAsResult,
    CategoryEvaluation,
    CategoryScores,
    DescriptionResult,
    HashtagsResult,
    HookEvaluation,
    HookLabResult,
    ImprovedScriptResult,
    IssueRecommendation,
    OllamaModelInfo,
    OllamaStatusResponse,
    PlatformOptimizationResult,
    ThumbnailsResult,
    TitlesResult,
)

T = TypeVar("T", bound=BaseModel)


def _model_matches(configured: str, installed_names: List[str]) -> bool:
    """Match exact tag or base name if ':latest' is omitted."""
    if not configured:
        return False
    target = configured.strip().lower()
    for name in installed_names:
        lower = name.strip().lower()
        if lower == target:
            return True
        if ":" not in target and lower == f"{target}:latest":
            return True
    return False


def _extract_json_object(raw: str) -> str:
    """Extract a JSON object cleanly from LLM output, stripping fences or thinking tags if present."""
    cleaned = raw.strip()
    # Strip <think>...</think> blocks emitted by reasoning models such as qwen3.
    cleaned = re.sub(r"<think>.*?</think>", "", cleaned, flags=re.DOTALL).strip()

    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned).strip()

    if cleaned.startswith("{") and cleaned.endswith("}"):
        return cleaned

    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        return cleaned[start : end + 1]
    return cleaned


async def check_ollama_status(
    base_url: Optional[str] = None,
    model_name: Optional[str] = None,
) -> OllamaStatusResponse:
    """Check Ollama connectivity and whether the configured model is installed."""
    cfg = get_runtime_settings()
    url = (base_url or cfg.ollama_base_url).rstrip("/")
    target_model = (model_name or cfg.ollama_model).strip()

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(f"{url}/api/tags")
            resp.raise_for_status()
            data = resp.json()
    except httpx.ConnectError:
        return OllamaStatusResponse(
            connected=False,
            base_url=url,
            configured_model=target_model,
            model_installed=False,
            installed_models=[],
            message=f"Cannot reach Ollama at {url}. Make sure Ollama is running ('ollama serve').",
        )
    except httpx.TimeoutException:
        return OllamaStatusResponse(
            connected=False,
            base_url=url,
            configured_model=target_model,
            model_installed=False,
            installed_models=[],
            message=f"Timed out trying to connect to Ollama at {url}.",
        )
    except httpx.HTTPError as exc:
        return OllamaStatusResponse(
            connected=False,
            base_url=url,
            configured_model=target_model,
            model_installed=False,
            installed_models=[],
            message=f"Ollama returned an HTTP error: {exc}",
        )

    models_raw = data.get("models") or []
    models: List[OllamaModelInfo] = [
        OllamaModelInfo(
            name=str(m.get("name", "")),
            size_bytes=m.get("size"),
            modified_at=m.get("modified_at"),
        )
        for m in models_raw
        if m.get("name")
    ]
    names = [m.name for m in models]
    installed = _model_matches(target_model, names)

    if installed:
        msg = f"Connected to Ollama. Model '{target_model}' is installed and ready."
    elif names:
        msg = f"Connected to Ollama, but '{target_model}' is not installed. Run 'ollama pull {target_model}' or choose an installed model in Settings."
    else:
        msg = f"Connected to Ollama, but no models are installed yet. Run 'ollama pull {target_model}'."

    return OllamaStatusResponse(
        connected=True,
        base_url=url,
        configured_model=target_model,
        model_installed=installed,
        installed_models=models,
        message=msg,
    )


async def _ensure_ollama_ready() -> Tuple[str, str, int, float, int]:
    cfg = get_runtime_settings()
    status = await check_ollama_status(cfg.ollama_base_url, cfg.ollama_model)
    if not status.connected:
        raise OllamaUnavailableError(status.message)
    if not status.model_installed:
        raise ModelNotInstalledError(status.message)
    return (
        cfg.ollama_base_url,
        cfg.ollama_model,
        cfg.ollama_timeout_seconds,
        cfg.ollama_temperature,
        cfg.ollama_num_ctx,
    )


def _compact_json_schema(schema: Any) -> Any:
    """Strip non-essential metadata (titles, descriptions, bounds) to keep Ollama's grammar lightweight."""
    if isinstance(schema, dict):
        drop = {"title", "description", "default", "minLength", "maxLength", "minItems", "maxItems"}
        return {k: _compact_json_schema(v) for k, v in schema.items() if k not in drop}
    if isinstance(schema, list):
        return [_compact_json_schema(item) for item in schema]
    return schema


def _pick_num_ctx(configured_ctx: int, system_prompt: str, user_prompt: str) -> int:
    """Use a smaller KV cache on short scripts to significantly speed up CPU inference."""
    total_chars = len(system_prompt) + len(user_prompt)
    if total_chars < 4500:
        return min(configured_ctx, 2048)
    return configured_ctx


async def _call_ollama_chat(
    *,
    base_url: str,
    model: str,
    timeout_seconds: int,
    temperature: float,
    num_ctx: int,
    num_predict: int,
    system_prompt: str,
    user_prompt: str,
    response_format: Any = "json",
) -> str:
    effective_ctx = _pick_num_ctx(num_ctx, system_prompt, user_prompt)
    payload: dict[str, Any] = {
        "model": model,
        "stream": False,
        "format": response_format,
        "keep_alive": "15m",
        "options": {
            "temperature": temperature,
            "num_ctx": effective_ctx,
            "num_predict": num_predict,
        },
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }

    if model.lower().startswith("qwen3"):
        payload["think"] = False

    timeout = httpx.Timeout(connect=15.0, read=float(timeout_seconds), write=30.0, pool=15.0)
    started = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(f"{base_url}/api/chat", json=payload)
            if resp.status_code == 400 and response_format != "json":
                # Fallback if Ollama build rejects a specific JSON schema construct
                payload["format"] = "json"
                resp = await client.post(f"{base_url}/api/chat", json=payload)
            if resp.status_code == 404:
                raise ModelNotInstalledError(
                    f"Ollama could not find model '{model}'. Pull it with 'ollama pull {model}' or select another model in Settings."
                )
            resp.raise_for_status()
            data = resp.json()
    except ModelNotInstalledError:
        raise
    except httpx.ConnectError as exc:
        raise OllamaUnavailableError(
            f"Lost connection to Ollama at {base_url}. Ensure Ollama is running."
        ) from exc
    except httpx.TimeoutException as exc:
        raise AITimeoutError(
            f"Ollama timed out after {timeout_seconds}s on '{model}' (CPU inference can be slow). Try a shorter script, increase Timeout in Settings, or switch to a smaller model."
        ) from exc
    except httpx.HTTPError as exc:
        raise OllamaUnavailableError(f"Ollama request failed: {exc}") from exc

    elapsed = time.perf_counter() - started
    eval_count = data.get("eval_count") or 0
    eval_duration_ns = data.get("eval_duration") or 0
    tps = (eval_count / (eval_duration_ns / 1e9)) if eval_duration_ns else 0.0
    print(
        f"[ollama] {model} ctx={effective_ctx} completed in {elapsed:.1f}s "
        f"({eval_count} tokens, {tps:.1f} tok/s)",
        flush=True,
    )

    message = data.get("message") or {}
    content = str(message.get("content", "")).strip()
    if not content:
        raise AIOutputError("Ollama returned an empty response. Please try again.")
    return content


async def _generate_validated_json(
    *,
    system_prompt: str,
    user_prompt: str,
    schema_cls: Type[T],
    temperature_override: Optional[float] = None,
    num_predict: int = 1100,
) -> Tuple[T, str]:
    """Call Ollama with grammar-constrained JSON schema, validate with Pydantic, and retry once if needed."""
    base_url, model, timeout_seconds, temperature, num_ctx = await _ensure_ollama_ready()
    temp = temperature if temperature_override is None else temperature_override
    json_schema = _compact_json_schema(schema_cls.model_json_schema())

    raw_output = await _call_ollama_chat(
        base_url=base_url,
        model=model,
        timeout_seconds=timeout_seconds,
        temperature=temp,
        num_ctx=num_ctx,
        num_predict=num_predict,
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        response_format=json_schema,
    )

    last_error = ""
    for attempt in range(2):
        json_text = _extract_json_object(raw_output)
        try:
            parsed = json.loads(json_text)
            validated = schema_cls.model_validate(parsed)
            return validated, model
        except (json.JSONDecodeError, ValidationError) as exc:
            last_error = str(exc)
            if attempt == 0:
                repair_prompt = build_repair_prompt(raw_output, last_error)
                raw_output = await _call_ollama_chat(
                    base_url=base_url,
                    model=model,
                    timeout_seconds=timeout_seconds,
                    temperature=0.0,
                    num_ctx=num_ctx,
                    num_predict=num_predict,
                    system_prompt=system_prompt,
                    user_prompt=repair_prompt,
                    response_format=json_schema,
                )

    raise AIOutputError(
        f"The local model ('{model}') returned invalid structured JSON even after a recovery retry. "
        f"Please try again or choose a stronger instruction-following model in Settings. Details: {last_error[:300]}"
    )


# ---------------------------------------------------------------------------
# High-level AI Tasks
# ---------------------------------------------------------------------------

def _extract_opening_hook(script: str) -> str:
    """Pull the actual opening line/sentence verbatim from the written script."""
    text = script.strip()
    if not text:
        return ""
    first_para = text.split("\n")[0].strip()
    match = re.match(r"^(.+?[.!?])(?:\s|$)", first_para)
    opening = match.group(1).strip() if match else first_para
    return opening[:220]


def _clamp_score(value: Any) -> int:
    try:
        return max(0, min(100, int(round(float(value)))))
    except (TypeError, ValueError):
        raise ValueError(f"Invalid score value: {value!r}")


def _to_str_list(value: Any) -> List[str]:
    if isinstance(value, list):
        return [str(x).strip() for x in value if str(x).strip()]
    if isinstance(value, str) and value.strip():
        return [value.strip()]
    return []


def _normalize_compact_analysis(
    parsed: dict[str, Any],
    *,
    script: str,
    target_audience: str,
) -> AIAnalysisPayload:
    """Expand the lean CPU-friendly JSON response into the full validated AIAnalysisPayload."""
    # Support both compact keys and legacy full keys cleanly.
    if "category_scores" in parsed and "script_summary" in parsed:
        return AIAnalysisPayload.model_validate(parsed)

    summary = str(parsed.get("summary") or "").strip()
    topic = str(parsed.get("topic") or "").strip()
    if not summary or not topic:
        raise ValueError("Missing required 'summary' or 'topic' in AI response.")

    raw_scores = parsed.get("scores") or {}
    raw_notes = parsed.get("notes") or {}
    keys = [
        "hook_strength",
        "clarity",
        "curiosity",
        "audience_relevance",
        "storytelling_flow",
        "pacing",
        "engagement",
        "cta",
    ]
    cat_kwargs: dict[str, CategoryEvaluation] = {}
    for k in keys:
        if k not in raw_scores:
            raise ValueError(f"Missing score for '{k}'.")
        score = _clamp_score(raw_scores[k])
        note = str(raw_notes.get(k) or "").strip() or f"Scored {score}/100 based on written script quality."
        if score >= 75:
            working = note
            needs = "Minor optional polish only."
        else:
            working = "Conveys core topic intent clearly."
            needs = note
        cat_kwargs[k] = CategoryEvaluation(
            score=score,
            explanation=note,
            what_is_working=working,
            what_needs_improvement=needs,
        )

    raw_hook = parsed.get("hook") or {}
    hook_eval = HookEvaluation(
        original_hook=_extract_opening_hook(script),
        assessment=str(raw_hook.get("assessment") or summary).strip(),
        is_specific=bool(raw_hook.get("specific", True)),
        creates_curiosity=bool(raw_hook.get("curiosity", False)),
        relevant_to_topic=bool(raw_hook.get("on_topic", True)),
    )

    recs: List[IssueRecommendation] = []
    for item in (parsed.get("fixes") or [])[:4]:
        if not isinstance(item, dict):
            continue
        orig = str(item.get("original") or "").strip()
        prob = str(item.get("problem") or "").strip()
        repl = str(item.get("replacement") or "").strip()
        reason = str(item.get("reason") or "").strip()
        if orig and prob and repl:
            recs.append(
                IssueRecommendation(
                    original_passage=orig,
                    problem=prob,
                    explanation=prob,
                    impact_on_script="",
                    recommended_replacement=repl,
                    reason=reason or "Improves written clarity and viewer interest.",
                    issue_type="objective",
                    optional=False,
                    priority="high" if len(recs) == 0 else "medium",
                )
            )

    audience_clean = target_audience.strip()
    audience_interp = (
        audience_clean
        if audience_clean
        else "General audience (target audience was not specified)."
    )
    uncertainty = [] if audience_clean else ["Target audience was not specified; relevance score assumes a general viewer."]

    return AIAnalysisPayload(
        script_summary=summary,
        main_topic=topic,
        target_audience_interpretation=audience_interp,
        uncertainty_notes=uncertainty,
        hook_analysis=hook_eval,
        category_scores=CategoryScores(**cat_kwargs),
        strengths=_to_str_list(parsed.get("strengths"))[:4],
        weaknesses=_to_str_list(parsed.get("weaknesses"))[:4],
        improvement_priorities=_to_str_list(parsed.get("priorities"))[:4],
        section_analysis=[],
        recommendations=recs,
    )


async def analyze_script(
    *,
    title: str,
    platform: str,
    category: str,
    target_audience: str,
    tone: str,
    script: str,
) -> Tuple[AIAnalysisPayload, str]:
    base_url, model, timeout_seconds, temperature, num_ctx = await _ensure_ollama_ready()
    user_prompt = build_analysis_user_prompt(
        title=title,
        platform=platform,
        category=category,
        target_audience=target_audience,
        tone=tone,
        script=script,
    )

    raw_output = await _call_ollama_chat(
        base_url=base_url,
        model=model,
        timeout_seconds=timeout_seconds,
        temperature=temperature,
        num_ctx=num_ctx,
        num_predict=550,
        system_prompt=ANALYSIS_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        response_format="json",
    )

    last_error = ""
    for attempt in range(2):
        json_text = _extract_json_object(raw_output)
        try:
            parsed = json.loads(json_text)
            if not isinstance(parsed, dict):
                raise ValueError("Top-level JSON must be an object.")
            validated = _normalize_compact_analysis(
                parsed,
                script=script,
                target_audience=target_audience,
            )
            return validated, model
        except (json.JSONDecodeError, ValidationError, ValueError) as exc:
            last_error = str(exc)
            if attempt == 0:
                repair_prompt = build_repair_prompt(raw_output, last_error)
                raw_output = await _call_ollama_chat(
                    base_url=base_url,
                    model=model,
                    timeout_seconds=timeout_seconds,
                    temperature=0.0,
                    num_ctx=num_ctx,
                    num_predict=550,
                    system_prompt=ANALYSIS_SYSTEM_PROMPT,
                    user_prompt=repair_prompt,
                    response_format="json",
                )

    raise AIOutputError(
        f"The local model ('{model}') returned invalid structured JSON even after a recovery retry. "
        f"Please try again or choose another model in Settings. Details: {last_error[:300]}"
    )


async def generate_hooks(
    *,
    title: str,
    platform: str,
    category: str,
    target_audience: str,
    script: str,
) -> HookLabResult:
    user_prompt = build_hooks_user_prompt(
        title=title,
        platform=platform,
        category=category,
        target_audience=target_audience,
        script=script,
    )
    result, _ = await _generate_validated_json(
        system_prompt=HOOKS_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        schema_cls=HookLabResult,
        temperature_override=0.35,
        num_predict=650,
    )
    return result


async def improve_script(
    *,
    title: str,
    platform: str,
    category: str,
    target_audience: str,
    tone: str,
    script: str,
    focus_areas: List[str],
    recommendations_summary: str,
) -> ImprovedScriptResult:
    user_prompt = build_improve_user_prompt(
        title=title,
        platform=platform,
        category=category,
        target_audience=target_audience,
        tone=tone,
        script=script,
        focus_areas=focus_areas,
        recommendations_summary=recommendations_summary,
    )
    result, _ = await _generate_validated_json(
        system_prompt=IMPROVE_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        schema_cls=ImprovedScriptResult,
        temperature_override=0.25,
        num_predict=1300,
    )
    if not result.focus_areas_applied:
        result.focus_areas_applied = list(focus_areas)
    return result


async def optimize_for_platform(
    *,
    title: str,
    original_platform: str,
    target_platform: str,
    category: str,
    target_audience: str,
    intended_duration_note: str,
    script: str,
) -> PlatformOptimizationResult:
    user_prompt = build_platform_user_prompt(
        title=title,
        original_platform=original_platform,
        target_platform=target_platform,
        category=category,
        target_audience=target_audience,
        intended_duration_note=intended_duration_note,
        script=script,
    )
    result, _ = await _generate_validated_json(
        system_prompt=PLATFORM_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        schema_cls=PlatformOptimizationResult,
        temperature_override=0.25,
        num_predict=1100,
    )
    result.platform = target_platform
    return result


async def generate_toolkit_item(
    *,
    kind: str,
    title: str,
    platform: str,
    category: str,
    target_audience: str,
    script: str,
) -> BaseModel:
    schema_map = {
        "titles": (TitlesResult, "10 relevant video titles", 400),
        "thumbnails": (ThumbnailsResult, "5 short thumbnail text suggestions", 160),
        "ctas": (CTAsResult, "5 relevant call-to-action alternatives", 260),
        "description": (DescriptionResult, "a video description", 350),
        "hashtags": (HashtagsResult, "8 to 12 relevant hashtags", 160),
    }
    schema_cls, task_desc, max_tokens = schema_map[kind]
    system_prompt = TOOLKIT_SYSTEM_PROMPTS[kind]
    user_prompt = build_toolkit_user_prompt(
        task=task_desc,
        title=title,
        platform=platform,
        category=category,
        target_audience=target_audience,
        script=script,
    )
    result, _ = await _generate_validated_json(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        schema_cls=schema_cls,
        temperature_override=0.35,
        num_predict=max_tokens,
    )
    return result
