from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import Ridge


# Mirrors the interest/category mapping pattern already used in your JS scorer.
INTEREST_CATEGORY_MAP: Dict[str, List[str]] = {
    "trekking": ["trekking", "adventure", "nature"],
    "adventure": ["adventure", "trekking", "nature"],
    "nature": ["nature", "wildlife", "trekking"],
    "culture": ["cultural", "popular"],
    "food": ["cultural", "popular"],
    "wildlife": ["wildlife", "nature"],
}

STYLE_BUDGET_FACTOR: Dict[str, float] = {
    "budget": 0.7,
    "backpacker": 0.65,
    "balanced": 1.0,
    "comfort": 1.3,
    "luxury": 1.8,
}


def _norm_str(v: Any) -> str:
    return str(v or "").lower().strip()


def _normalize_0_1(x: float, min_x: float, max_x: float) -> float:
    if max_x <= min_x:
        return 0.0
    return float(np.clip((x - min_x) / (max_x - min_x), 0.0, 1.0))


def interest_match_score(
    user_interests: Sequence[str],
    category: str,
    tags: Sequence[str] = (),
    popular_for: Sequence[str] = (),
) -> float:
    """
    Score interests by counting how many interests have a semantic match against:
    - destination.category (via INTEREST_CATEGORY_MAP)
    - destination.tags (substring match)
    - destination.popularFor (substring match)
    Output is in [0, 1].
    """
    interests = [_norm_str(x) for x in (user_interests or []) if _norm_str(x)]
    if not interests:
        # No preference => give a small baseline match.
        return 0.25

    cat = _norm_str(category)
    tag_list = [_norm_str(t) for t in (tags or [])]
    pop_list = [_norm_str(p) for p in (popular_for or [])]

    hits = 0
    for interest in interests:
        mapped = INTEREST_CATEGORY_MAP.get(interest, [interest])
        if cat in mapped or any(interest in t or t in interest for t in tag_list) or any(
            interest in p or p in interest for p in pop_list
        ):
            hits += 1
    return hits / len(interests)


def season_fit_score(item_best_months: Sequence[int], month: str) -> float:
    """
    Month fit is binary for a thesis-friendly baseline:
    - if month is set and present in bestMonths => 1.0
    - if month is set and not present => 0.0
    - if month not set => 0.5 baseline
    """
    if not month:
        return 0.5
    m = _norm_str(month)
    if not item_best_months:
        return 0.4

    month_to_int = {
        "jan": 1,
        "feb": 2,
        "mar": 3,
        "apr": 4,
        "may": 5,
        "jun": 6,
        "jul": 7,
        "aug": 8,
        "sep": 9,
        "oct": 10,
        "nov": 11,
        "dec": 12,
    }
    # Accept either "Aug" style or already-numeric month strings.
    if m in month_to_int:
        target = month_to_int[m]
    else:
        try:
            target = int(m)
        except ValueError:
            return 0.5

    return 1.0 if int(target) in [int(x) for x in item_best_months] else 0.0


def style_budget_factor(travel_style: str) -> float:
    style = _norm_str(travel_style)
    return STYLE_BUDGET_FACTOR.get(style, 1.0)


@dataclass
class WeightedScoringWeights:
    # All weights should be non-negative. Score is a weighted average then scaled to [0, 100].
    interest: float = 0.35
    budget: float = 0.25
    season: float = 0.15
    quality: float = 0.15
    popularity: float = 0.10


class DestinationWeightedScorer:
    def __init__(self, weights: Optional[WeightedScoringWeights] = None):
        self.weights = weights or WeightedScoringWeights()

    def score(self, destination: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, Any]:
        days = max(1, int(prefs.get("days") or 3))
        budget = float(prefs.get("budget") or 0)
        month = str(prefs.get("month") or "").strip()
        interests = prefs.get("interests") or []
        travel_style = prefs.get("travelStyle") or ""

        estimated_daily = float(destination.get("estimatedDailyBudget") or 5000)
        style_factor = style_budget_factor(travel_style)
        trip_cost_est = estimated_daily * days * style_factor

        # Feature 1: interest match
        interest = interest_match_score(
            user_interests=interests,
            category=destination.get("category") or "",
            tags=destination.get("tags") or [],
            popular_for=destination.get("popularFor") or [],
        )

        # Feature 2: budget compatibility (higher if within budget)
        if budget > 0 and trip_cost_est > 0:
            ratio = budget / trip_cost_est  # >1 => under budget
            # Map ratio ranges to [0,1]
            budget_score = float(np.clip((ratio - 0.6) / (1.4 - 0.6), 0.0, 1.0))
        else:
            budget_score = 0.55

        # Feature 3: season fit
        season = season_fit_score(destination.get("bestMonths") or [], month)

        # Feature 4: quality (rating + review volume)
        rating = float(destination.get("rating") or 4.7)
        review_count = float(destination.get("reviewCount") or 120)
        rating_norm = _normalize_0_1(rating, 0.0, 5.0)
        quality = 0.7 * rating_norm + 0.3 * _normalize_0_1(np.log1p(review_count), 0.0, np.log1p(5000))

        # Feature 5: popularity
        popularity = 1.0 if bool(destination.get("isPopular")) else 0.0

        w_sum = (
            self.weights.interest
            + self.weights.budget
            + self.weights.season
            + self.weights.quality
            + self.weights.popularity
        )
        w_sum = max(w_sum, 1e-9)

        weighted_avg = (
            self.weights.interest * interest
            + self.weights.budget * budget_score
            + self.weights.season * season
            + self.weights.quality * quality
            + self.weights.popularity * popularity
        ) / w_sum

        score_100 = int(np.clip(round(weighted_avg * 100), 0, 100))

        # Explanation string (thesis-friendly)
        explanation_parts = [
            f"Interest match: {interest:.2f}",
            f"Budget fit: {budget_score:.2f}",
            f"Season fit: {season:.2f}",
            f"Quality: {quality:.2f}",
        ]
        if popularity > 0:
            explanation_parts.append("Popular option")

        return {
            "destination_id": str(destination.get("_id") or destination.get("id") or ""),
            "score": score_100,
            "explanation": "; ".join(explanation_parts),
        }


def build_text_vectorizer(texts: Sequence[str]) -> Tuple[TfidfVectorizer, Any]:
    """
    Fits a TF-IDF vectorizer on provided texts.
    Returns (vectorizer, matrix).
    """
    vec = TfidfVectorizer(
        lowercase=True,
        stop_words="english",
        ngram_range=(1, 2),
        min_df=1,
    )
    X = vec.fit_transform(texts)
    return vec, X


def compute_interest_text_similarity(
    vec: TfidfVectorizer,
    item_text: str,
    user_interests_text: str,
) -> float:
    """
    Cosine similarity between item_text and user interests string.
    """
    from sklearn.metrics.pairwise import cosine_similarity

    item_vec = vec.transform([item_text])
    user_vec = vec.transform([user_interests_text])
    sim = cosine_similarity(item_vec, user_vec)[0, 0]
    return float(sim)


class RidgePreferenceModel:
    """
    A minimal "ML wrapper" that learns weights for engineered features.

    Train-time data should look like:
      - X: feature vectors built per (user, item) pair
      - y: target score/label (e.g., scaled rating, or "liked" from reviews/bookings)
    """

    def __init__(self, alpha: float = 1.0):
        self.model = Ridge(alpha=alpha)

    def fit(self, X: np.ndarray, y: np.ndarray) -> "RidgePreferenceModel":
        self.model.fit(X, y)
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        return self.model.predict(X)


@dataclass
class HotelWeightedScoringWeights:
    quality: float = 0.45
    price: float = 0.25
    stars: float = 0.10
    amenities: float = 0.10
    popularity: float = 0.10


class HotelWeightedScorer:
    """
    Baseline weighted scorer for Hotels.

    Expected hotel fields (from your Mongoose model):
      - pricePerNight, stars, rating, reviewCount, amenities, propertyType, isFeatured/isPopular
      - destination (string)
    """

    def __init__(self, weights: Optional[HotelWeightedScoringWeights] = None):
        self.weights = weights or HotelWeightedScoringWeights()

    def score(self, hotel: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, Any]:
        budget = float(prefs.get("budget") or 0)
        days = max(1, int(prefs.get("days") or 1))
        month = str(prefs.get("month") or "").strip()  # unused baseline; kept for extensibility

        amenities_wanted = prefs.get("amenities") or []
        destination_pref = _norm_str(prefs.get("destination") or prefs.get("hotelDestination") or "")

        price_per_night = float(hotel.get("pricePerNight") or 0)
        rating = float(hotel.get("rating") or 4.0)
        review_count = float(hotel.get("reviewCount") or 100)
        stars = float(hotel.get("stars") or 3)

        # Quality
        rating_norm = _normalize_0_1(rating, 0.0, 5.0)
        quality = 0.7 * rating_norm + 0.3 * _normalize_0_1(
            np.log1p(review_count), 0.0, np.log1p(5000)
        )

        # Price compatibility: use a daily budget estimate
        # (Assumption: your trip budget is for the whole trip; we approximate per-night budget.)
        if budget > 0 and price_per_night > 0:
            est_daily_budget = budget / max(1, days)
            # Higher when hotel is cheaper than daily budget.
            ratio = est_daily_budget / price_per_night
            price_score = float(np.clip((ratio - 0.6) / (1.6 - 0.6), 0.0, 1.0))
        else:
            price_score = 0.55

        # Stars as a small boost (0–1)
        stars_score = _normalize_0_1(stars, 1.0, 5.0)

        # Amenities fit (Jaccard-like overlap)
        wanted = {_norm_str(a) for a in amenities_wanted if _norm_str(a)}
        have = {_norm_str(a) for a in (hotel.get("amenities") or []) if _norm_str(a)}
        if wanted:
            amenities_score = len(wanted.intersection(have)) / max(1, len(wanted))
        else:
            amenities_score = 0.5

        popularity = 1.0 if bool(hotel.get("isPopular")) else 0.0
        featured = 1.0 if bool(hotel.get("isFeatured")) else 0.0

        # Destination match (soft): in real systems you’d filter; here we keep as a feature.
        destination_fit = 1.0 if destination_pref and _norm_str(hotel.get("destination")) == destination_pref else 0.0

        w_sum = (
            self.weights.quality
            + self.weights.price
            + self.weights.stars
            + self.weights.amenities
            + self.weights.popularity
        )
        w_sum = max(w_sum, 1e-9)

        weighted_avg = (
            self.weights.quality * quality
            + self.weights.price * price_score
            + self.weights.stars * stars_score
            + self.weights.amenities * amenities_score
            + self.weights.popularity * popularity
        ) / w_sum

        # Featured is a small post-boost (keeps explanation simple)
        score_100 = int(np.clip(round(weighted_avg * 100 + 3 * featured + 2 * destination_fit), 0, 100))

        explanation = (
            f"Quality: {quality:.2f}; Price fit: {price_score:.2f}; Amenities fit: {amenities_score:.2f}"
        )
        return {"hotel_id": str(hotel.get("_id") or hotel.get("id") or ""), "score": score_100, "explanation": explanation}


@dataclass
class GuideWeightedScoringWeights:
    specialization: float = 0.35
    languages: float = 0.15
    price: float = 0.20
    quality: float = 0.20
    experience: float = 0.10


def _interest_to_guide_specializations(user_interests: Sequence[str]) -> List[str]:
    interests = [_norm_str(x) for x in (user_interests or []) if _norm_str(x)]
    # Map interests to your Guide model enums.
    mapped = []
    for i in interests:
        if i in ("trekking", "adventure"):
            mapped.append("Trekking" if i == "trekking" else "Adventure")
        if i == "wildlife":
            mapped.append("Wildlife")
        if i in ("culture", "food"):
            mapped.append("Cultural")
        if i in ("nature",):
            mapped.append("Adventure")
        # If user has broad interests, “City” can be a safe fallback.
        if i and i not in ("trekking", "adventure", "wildlife", "culture", "food", "nature"):
            mapped.append("City")
    return list(dict.fromkeys(mapped))  # preserve order + dedupe


class GuideWeightedScorer:
    """
    Baseline weighted scorer for Guides.
    """

    def __init__(self, weights: Optional[GuideWeightedScoringWeights] = None):
        self.weights = weights or GuideWeightedScoringWeights()

    def score(self, guide: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, Any]:
        budget = float(prefs.get("budget") or 0)
        days = max(1, int(prefs.get("days") or 1))
        interests = prefs.get("interests") or []

        # Language preferences (optional)
        preferred_languages = prefs.get("languages") or prefs.get("language") or []
        if isinstance(preferred_languages, str):
            preferred_languages = [preferred_languages]

        # Features
        guide_spec = str(guide.get("specialization") or "")
        spec_candidates = _interest_to_guide_specializations(interests)
        specialization_fit = 1.0 if spec_candidates and guide_spec in spec_candidates else 0.0

        wanted_langs = {_norm_str(l) for l in preferred_languages if _norm_str(l)}
        have_langs = {_norm_str(l) for l in (guide.get("languages") or []) if _norm_str(l)}
        if wanted_langs:
            languages_fit = len(wanted_langs.intersection(have_langs)) / max(1, len(wanted_langs))
        else:
            languages_fit = 0.5

        daily_rate = float(guide.get("dailyRate") or 0)
        if budget > 0 and daily_rate > 0:
            est_daily_budget = budget / max(1, days)
            ratio = est_daily_budget / daily_rate
            price_score = float(np.clip((ratio - 0.6) / (1.6 - 0.6), 0.0, 1.0))
        else:
            price_score = 0.55

        rating = float(guide.get("rating") or 4.0)
        review_count = float(guide.get("reviewCount") or 100)
        rating_norm = _normalize_0_1(rating, 0.0, 5.0)
        quality = 0.7 * rating_norm + 0.3 * _normalize_0_1(np.log1p(review_count), 0.0, np.log1p(5000))

        experience_years = float(guide.get("experienceYears") or 0)
        experience_score = _normalize_0_1(experience_years, 0.0, 30.0)

        w_sum = self.weights.specialization + self.weights.languages + self.weights.price + self.weights.quality + self.weights.experience
        w_sum = max(w_sum, 1e-9)

        weighted_avg = (
            self.weights.specialization * specialization_fit
            + self.weights.languages * languages_fit
            + self.weights.price * price_score
            + self.weights.quality * quality
            + self.weights.experience * experience_score
        ) / w_sum

        score_100 = int(np.clip(round(weighted_avg * 100), 0, 100))
        explanation = (
            f"Specialization match: {specialization_fit:.2f}; Language fit: {languages_fit:.2f}; "
            f"Price fit: {price_score:.2f}; Quality: {quality:.2f}"
        )
        return {"guide_id": str(guide.get("_id") or guide.get("id") or ""), "score": score_100, "explanation": explanation}


@dataclass
class ActivityWeightedScoringWeights:
    category: float = 0.30
    difficulty: float = 0.10
    duration: float = 0.10
    price: float = 0.20
    quality: float = 0.20
    popularity: float = 0.10


def _interest_to_activity_categories(user_interests: Sequence[str]) -> List[str]:
    interests = [_norm_str(x) for x in (user_interests or []) if _norm_str(x)]
    mapped = []
    for i in interests:
        if i in ("trekking", "adventure"):
            mapped.append("Adventure")
            mapped.append("Outdoor")
        if i in ("nature",):
            mapped.append("Outdoor")
            mapped.append("Wildlife")
        if i == "wildlife":
            mapped.append("Wildlife")
        if i in ("culture", "food"):
            mapped.append("Culture")
            mapped.append("Food & Drink")
        if i == "photography":
            mapped.append("Photography")
    return list(dict.fromkeys(mapped))


class ActivityWeightedScorer:
    def __init__(self, weights: Optional[ActivityWeightedScoringWeights] = None):
        self.weights = weights or ActivityWeightedScoringWeights()

    def score(self, activity: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, Any]:
        budget = float(prefs.get("budget") or 0)
        days = max(1, int(prefs.get("days") or 1))
        interests = prefs.get("interests") or []

        category_fit_categories = _interest_to_activity_categories(interests)
        activity_category = str(activity.get("category") or "")
        category_fit = 1.0 if category_fit_categories and activity_category in category_fit_categories else 0.0

        preferred_difficulty = prefs.get("difficulty")
        if preferred_difficulty:
            difficulty_fit = 1.0 if str(activity.get("difficulty") or "") == str(preferred_difficulty) else 0.0
        else:
            difficulty_fit = 0.5

        # Duration fit: accept buckets similar to your Activity filter logic.
        preferred_buckets = prefs.get("durationBuckets") or prefs.get("duration") or []
        if isinstance(preferred_buckets, str):
            preferred_buckets = [preferred_buckets]
        duration_hours = float(activity.get("durationHours") or 0)
        bucket_fit = 0.0
        if not preferred_buckets:
            bucket_fit = 0.5
        else:
            buckets = set(str(b) for b in preferred_buckets)
            if "short" in buckets and duration_hours <= 3:
                bucket_fit = 1.0
            elif "half" in buckets and 3 < duration_hours <= 6:
                bucket_fit = 1.0
            elif "full" in buckets and 6 < duration_hours <= 12:
                bucket_fit = 1.0
            elif "multi" in buckets and duration_hours > 12:
                bucket_fit = 1.0

        price = float(activity.get("price") or 0)
        if budget > 0 and price > 0:
            est_daily_budget = budget / max(1, days)
            ratio = est_daily_budget / price
            price_fit = float(np.clip((ratio - 0.6) / (1.6 - 0.6), 0.0, 1.0))
        else:
            price_fit = 0.55

        rating = float(activity.get("rating") or 4.0)
        review_count = float(activity.get("reviewCount") or 100)
        rating_norm = _normalize_0_1(rating, 0.0, 5.0)
        quality = 0.7 * rating_norm + 0.3 * _normalize_0_1(np.log1p(review_count), 0.0, np.log1p(5000))

        popularity = 1.0 if bool(activity.get("isPopular")) else 0.0

        w_sum = (
            self.weights.category
            + self.weights.difficulty
            + self.weights.duration
            + self.weights.price
            + self.weights.quality
            + self.weights.popularity
        )
        w_sum = max(w_sum, 1e-9)

        weighted_avg = (
            self.weights.category * category_fit
            + self.weights.difficulty * difficulty_fit
            + self.weights.duration * bucket_fit
            + self.weights.price * price_fit
            + self.weights.quality * quality
            + self.weights.popularity * popularity
        ) / w_sum

        score_100 = int(np.clip(round(weighted_avg * 100), 0, 100))
        explanation = (
            f"Category fit: {category_fit:.2f}; Difficulty fit: {difficulty_fit:.2f}; "
            f"Duration fit: {bucket_fit:.2f}; Price fit: {price_fit:.2f}; Quality: {quality:.2f}"
        )
        return {
            "activity_id": str(activity.get("_id") or activity.get("id") or ""),
            "score": score_100,
            "explanation": explanation,
        }

