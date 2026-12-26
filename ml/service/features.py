"""Feature engineering aligned with server/src/services/planning scorers."""

from __future__ import annotations

import math
import re
from typing import Any, Dict, List, Optional, Sequence

INTEREST_CATEGORY_MAP = {
    "trekking": ["trekking", "adventure", "nature"],
    "adventure": ["adventure", "trekking", "nature"],
    "nature": ["nature", "wildlife", "trekking"],
    "culture": ["cultural", "popular"],
    "food": ["cultural", "popular"],
    "wildlife": ["wildlife", "nature"],
}

STYLE_BUDGET_FACTOR = {
    "budget": 0.7,
    "backpacker": 0.65,
    "balanced": 1.0,
    "comfort": 1.3,
    "luxury": 1.8,
}

INTEREST_TO_SPECIALIZATION = {
    "trekking": "trekking",
    "adventure": "adventure",
    "nature": "adventure",
    "wildlife": "wildlife",
    "culture": "cultural",
    "food": "cultural",
    "photography": "photography",
}

INTEREST_TO_ACTIVITY = {
    "trekking": ["adventure", "outdoor"],
    "adventure": ["adventure", "outdoor"],
    "nature": ["outdoor", "wildlife"],
    "culture": ["culture", "food & drink"],
    "food": ["culture", "food & drink"],
    "wildlife": ["wildlife", "outdoor"],
    "photography": ["photography"],
}

MONTH_MAP = {
    "january": 1,
    "jan": 1,
    "february": 2,
    "feb": 2,
    "march": 3,
    "mar": 3,
    "april": 4,
    "apr": 4,
    "may": 5,
    "june": 6,
    "jun": 6,
    "july": 7,
    "jul": 7,
    "august": 8,
    "aug": 8,
    "september": 9,
    "sep": 9,
    "october": 10,
    "oct": 10,
    "november": 11,
    "nov": 11,
    "december": 12,
    "dec": 12,
}


def _norm(value: Any) -> str:
    return str(value or "").lower().strip()


def _parse_month(month: Any) -> Optional[int]:
    if month is None or month == "":
        return None
    key = _norm(month)
    if key in MONTH_MAP:
        return MONTH_MAP[key]
    try:
        n = int(float(month))
        return n if 1 <= n <= 12 else None
    except (TypeError, ValueError):
        return None


def _quality(rating: Any, review_count: Any) -> float:
    r = float(rating) if rating is not None else 0.0
    c = float(review_count) if review_count is not None else 0.0
    return 0.7 * (r / 5.0) + 0.3 * (math.log1p(c) / math.log1p(5000))


def _clip01(x: float) -> float:
    return max(0.0, min(1.0, x))


def destination_features(item: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, float]:
    interests = [_norm(i) for i in (prefs.get("interests") or []) if _norm(i)]
    category = _norm(item.get("category"))
    tags = [_norm(t) for t in (item.get("tags") or [])]
    popular_for = [_norm(t) for t in (item.get("popularFor") or [])]

    if interests:
        hits = 0
        for interest in interests:
            mapped = INTEREST_CATEGORY_MAP.get(interest, [interest])
            if (
                category in mapped
                or any(interest in t or t in interest for t in tags)
                or any(interest in t or t in interest for t in popular_for)
            ):
                hits += 1
        interest_fit = hits / len(interests)
    else:
        interest_fit = 0.45

    user_text = " ".join(interests)
    corpus = " ".join(
        str(x)
        for x in [
            item.get("name"),
            item.get("tagline"),
            item.get("description"),
            item.get("about"),
            item.get("category"),
            *(item.get("tags") or []),
            *(item.get("popularFor") or []),
        ]
        if x
    ).lower()
    if user_text and corpus:
        user_tokens = set(re.split(r"\s+", user_text))
        dest_tokens = [t for t in re.split(r"\s+", corpus) if t]
        overlap = sum(1 for t in dest_tokens if t in user_tokens)
        tfidf_sim = overlap / len(dest_tokens) if dest_tokens else 0.0
    else:
        tfidf_sim = 0.0

    days = int(float(prefs.get("days") or 0))
    budget = float(prefs.get("budget") or 0)
    style = _norm(prefs.get("travelStyle")) or "balanced"
    style_factor = STYLE_BUDGET_FACTOR.get(style, 1.0)
    est_daily = float(item.get("estimatedDailyBudget") or 0)
    trip_cost = est_daily * days * style_factor
    if budget > 0 and trip_cost > 0:
        budget_fit = _clip01((budget / trip_cost - 0.6) / (1.6 - 0.6))
    else:
        budget_fit = 0.55

    month = _parse_month(prefs.get("month"))
    best_months = item.get("bestMonths") or []
    if month and best_months:
        season_fit = 1.0 if month in best_months else 0.0
    else:
        season_fit = 0.5

    return {
        "interest_fit": interest_fit,
        "tfidf_sim": tfidf_sim,
        "budget_fit": budget_fit,
        "season_fit": season_fit,
        "quality_comp": _quality(item.get("rating"), item.get("reviewCount")),
        "popularity": 1.0 if item.get("isPopular") else 0.0,
    }


def hotel_features(item: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, float]:
    budget = float(prefs.get("budget") or 0)
    days = int(float(prefs.get("days") or 0))
    price = float(item.get("pricePerNight") or 0)
    style = _norm(prefs.get("travelStyle")) or "balanced"
    style_factor = STYLE_BUDGET_FACTOR.get(style, 1.0)

    if budget > 0 and price > 0 and days > 0:
        share = (price * days * style_factor) / budget
        price_fit = _clip01(1.2 - share)
    else:
        price_fit = 0.55

    stars = float(item.get("stars") or 0)
    if not (stars > 0):
        style_fit = 0.5
    elif style == "luxury":
        style_fit = 1.0 if stars >= 4 else 0.3
    elif style in ("budget", "backpacker"):
        style_fit = 1.0 if stars <= 3 else 0.4
    else:
        style_fit = 0.9 if 3 <= stars <= 4 else 0.6

    return {
        "price_fit": price_fit,
        "quality_comp": _quality(item.get("rating"), item.get("reviewCount")),
        "stars_norm": stars / 5.0,
        "style_fit": style_fit,
        "featured": 1.0 if item.get("isFeatured") else 0.0,
        "verified": 1.0 if item.get("verified") else 0.0,
    }


def guide_features(item: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, float]:
    interests = [_norm(i) for i in (prefs.get("interests") or []) if _norm(i)]
    spec = _norm(item.get("specialization"))
    if interests:
        hits = 0
        for interest in interests:
            mapped = INTEREST_TO_SPECIALIZATION.get(interest, interest)
            if mapped in spec or spec in mapped:
                hits += 1
        interest_fit = hits / len(interests)
    else:
        interest_fit = 0.45

    budget = float(prefs.get("budget") or 0)
    days = int(float(prefs.get("days") or 0))
    rate = float(item.get("dailyRate") or 0)
    if budget > 0 and rate > 0 and days > 0:
        ratio = budget / days / rate
        budget_fit = _clip01((ratio - 0.6) / (1.6 - 0.6))
    else:
        budget_fit = 0.55

    years = float(item.get("experienceYears") or 0)
    return {
        "interest_fit": interest_fit,
        "budget_fit": budget_fit,
        "quality_comp": _quality(item.get("rating"), item.get("reviewCount")),
        "experience_norm": min(1.0, years / 15.0),
        "top_rated": 1.0 if item.get("isTopRated") else 0.0,
        "verified": 1.0 if item.get("verified") else 0.0,
    }


def activity_features(item: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, float]:
    interests = [_norm(i) for i in (prefs.get("interests") or []) if _norm(i)]
    cat = _norm(item.get("category"))
    if interests:
        hits = 0
        for interest in interests:
            mapped = INTEREST_TO_ACTIVITY.get(interest, [interest])
            if cat in mapped:
                hits += 1
        category_fit = hits / len(interests)
    else:
        category_fit = 0.45

    preferred = _norm(prefs.get("preferredDifficulty"))
    difficulty = _norm(item.get("difficulty"))
    difficulty_fit = 1.0 if preferred and preferred == difficulty else (0.5 if not preferred else 0.0)

    budget = float(prefs.get("budget") or 0)
    days = max(1, int(float(prefs.get("days") or 1)))
    budget_per_day = budget / days if budget > 0 else 0.0
    price = float(item.get("price") or 0)
    if price and budget_per_day:
        ratio = budget_per_day / price
        price_fit = _clip01((ratio - 0.6) / (1.6 - 0.6))
    else:
        price_fit = 0.55

    duration_hours = float(item.get("durationHours") or 0)
    if duration_hours:
        if days <= 4:
            duration_fit = 1.0 if duration_hours <= 3 else (0.75 if duration_hours <= 6 else 0.25)
        elif days <= 8:
            duration_fit = 0.9 if duration_hours <= 6 else (0.7 if duration_hours <= 12 else 0.4)
        else:
            duration_fit = 0.65
    else:
        duration_fit = 0.5

    return {
        "category_fit": category_fit,
        "difficulty_fit": difficulty_fit,
        "duration_fit": duration_fit,
        "price_fit": price_fit,
        "quality_comp": _quality(item.get("rating"), item.get("reviewCount")),
        "popularity": 1.0 if item.get("isPopular") else 0.0,
    }


FEATURE_BUILDERS = {
    "destination": destination_features,
    "hotel": hotel_features,
    "guide": guide_features,
    "activity": activity_features,
}


def rule_score(entity: str, features: Dict[str, float], available: bool = False) -> float:
    f = features
    if entity == "destination":
        score = 40.0
        score += f.get("interest_fit", 0) * 35
        score += f.get("budget_fit", 0) * 20
        score += f.get("season_fit", 0) * 15
        score += f.get("quality_comp", 0) * 10
        score += f.get("popularity", 0) * 5
        return max(0.0, min(100.0, score))

    if entity == "hotel":
        score = (
            f.get("quality_comp", 0) * 45
            + f.get("price_fit", 0) * 25
            + f.get("style_fit", 0) * 15
            + f.get("stars_norm", 0) * 10
            + (15 if available else 0)
            + f.get("featured", 0) * 5
        )
        return max(0.0, min(100.0, score))

    if entity == "guide":
        score = (
            f.get("interest_fit", 0) * 35
            + f.get("quality_comp", 0) * 25
            + f.get("budget_fit", 0) * 15
            + f.get("experience_norm", 0) * 10
            + (15 if available else 0)
            + f.get("top_rated", 0) * 5
        )
        return max(0.0, min(100.0, score))

    if entity == "activity":
        weighted = (
            f.get("category_fit", 0) * 0.3
            + f.get("difficulty_fit", 0) * 0.1
            + f.get("duration_fit", 0) * 0.1
            + f.get("price_fit", 0) * 0.2
            + f.get("quality_comp", 0) * 0.2
            + f.get("popularity", 0) * 0.1
        )
        return max(0.0, min(100.0, weighted * 100.0))

    return 50.0


def build_explanation(entity: str, item: Dict[str, Any], features: Dict[str, float], ml_active: bool) -> str:
    parts: List[str] = []
    if entity == "destination":
        parts.append(f"Interest fit {features.get('interest_fit', 0):.2f}")
        parts.append(f"Budget fit {features.get('budget_fit', 0):.2f}")
        if features.get("popularity"):
            parts.append("Popular destination")
    elif entity == "hotel":
        parts.append(f"NPR {int(float(item.get('pricePerNight') or 0)):,}/night")
        parts.append(f"Price fit {features.get('price_fit', 0):.2f}")
    elif entity == "guide":
        parts.append(str(item.get("specialization") or "Guide"))
        parts.append(f"NPR {int(float(item.get('dailyRate') or 0)):,}/day")
    elif entity == "activity":
        parts.append(f"Category fit {features.get('category_fit', 0):.2f}")
        parts.append(f"Price fit {features.get('price_fit', 0):.2f}")
    if ml_active:
        parts.append("Ranked by Python ML recommendation service")
    return " · ".join(parts) if parts else "Recommended match"
