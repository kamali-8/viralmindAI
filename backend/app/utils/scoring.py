"""Deterministic scoring weights and spoken duration estimator."""

from __future__ import annotations

import math
import re
from typing import Dict

CATEGORY_WEIGHTS: Dict[str, float] = {
    "hook_strength": 0.20,
    "clarity": 0.15,
    "curiosity": 0.15,
    "audience_relevance": 0.15,
    "storytelling_flow": 0.10,
    "pacing": 0.10,
    "engagement": 0.10,
    "cta": 0.05,
}

CATEGORY_LABELS: Dict[str, str] = {
    "hook_strength": "Hook Strength",
    "clarity": "Clarity",
    "curiosity": "Curiosity",
    "audience_relevance": "Audience Relevance",
    "storytelling_flow": "Storytelling and Flow",
    "pacing": "Pacing",
    "engagement": "Engagement",
    "cta": "Call to Action (CTA)",
}

DEFAULT_WPM = 150
SLOW_WPM = 130
FAST_WPM = 165


def compute_weighted_overall_score(category_scores: Dict[str, int]) -> int:
    """Compute overall score (0-100) deterministically from the weighted category scores."""
    total = 0.0
    for key, weight in CATEGORY_WEIGHTS.items():
        if key not in category_scores:
            raise ValueError(f"Missing category score for '{key}'.")
        clamped = max(0, min(100, int(category_scores[key])))
        total += clamped * weight
    return int(round(total))


def count_words(text: str) -> int:
    return len(re.findall(r"\b[\w']+\b", text))


def format_seconds(seconds: int) -> str:
    mins, rem = divmod(max(0, int(seconds)), 60)
    if mins == 0:
        return f"{rem}s"
    if rem == 0:
        return f"{mins}m"
    return f"{mins}m {rem}s"


def estimate_speaking_duration(text: str) -> Dict[str, object]:
    """Estimate spoken duration from written word count (no audio processing)."""
    words = count_words(text)
    if words == 0:
        return {
            "word_count": 0,
            "char_count": len(text),
            "estimated_seconds": 0,
            "min_seconds": 0,
            "max_seconds": 0,
            "formatted": "0s",
            "range_formatted": "0s",
            "words_per_minute_baseline": DEFAULT_WPM,
        }

    estimated_seconds = max(1, int(round((words / DEFAULT_WPM) * 60)))
    min_seconds = max(1, int(math.floor((words / FAST_WPM) * 60)))
    max_seconds = max(1, int(math.ceil((words / SLOW_WPM) * 60)))

    return {
        "word_count": words,
        "char_count": len(text),
        "estimated_seconds": estimated_seconds,
        "min_seconds": min_seconds,
        "max_seconds": max_seconds,
        "formatted": format_seconds(estimated_seconds),
        "range_formatted": f"{format_seconds(min_seconds)} - {format_seconds(max_seconds)}",
        "words_per_minute_baseline": DEFAULT_WPM,
    }
