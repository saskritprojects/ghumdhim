"""
Build a (user prefs, destination features) training dataset for destination recommendation.

Chosen setting (per user):
  - C: both external online datasets + your app labels
  - 1: recommend by destination similarity to interests + weather suitability

Important:
  - This script uses your MongoDB collections for labels/features.
  - External dataset integration is implemented as optional enrichment (quality stats).
  - Kaggle downloads typically require login; this script uses an external GitHub-hosted Nepal
    tourist-attraction dataset when possible, plus an optional NASA POWER weather enrichment.

Outputs:
  - ml/datasets/destination_dataset.csv

How "labels y" are created (app-only supervision):
  - Wishlist: positive label (y_like=1)
  - Reviews: destination rating => y_rating=rating, y_like=1 if rating>=4 else 0
  - Negatives are sampled from destinations not in wishlist/review positives for the user.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import random
import re
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import numpy as np
import pandas as pd
import requests
from bson import ObjectId
from pymongo import MongoClient
from sklearn.feature_extraction.text import TfidfVectorizer

try:
    from tqdm import tqdm
except Exception:  # pragma: no cover
    tqdm = lambda x, **_: x  # type: ignore


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[2]


def _candidate_server_env_paths() -> List[Path]:
    root = _repo_root()
    cwd = Path.cwd()
    return [
        root / "server" / ".env",
        cwd / "server" / ".env",
        cwd / ".env",
        root / ".env",
    ]


def _load_dotenv_file(path: Path) -> Dict[str, str]:
    """Minimal .env loader (KEY=VALUE). Does not override existing env vars."""
    values: Dict[str, str] = {}
    if not path.exists():
        return values
    text = path.read_text(encoding="utf-8-sig")  # utf-8-sig strips BOM on Windows
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip().lstrip("\ufeff")
        value = value.strip().strip('"').strip("'")
        if not key:
            continue
        values[key] = value
        if key not in os.environ or not str(os.environ.get(key) or "").strip():
            os.environ[key] = value
    return values


def resolve_mongo_uri(cli_uri: str = "") -> str:
    """
    Resolve Mongo URI in order:
      1) --mongo-uri CLI arg
      2) process env MONGO_URI
      3) server/.env MONGO_URI (or repo/.env)
    """
    if cli_uri and cli_uri.strip():
        return cli_uri.strip()

    env_uri = (os.environ.get("MONGO_URI") or "").strip()
    if env_uri:
        return env_uri

    for env_path in _candidate_server_env_paths():
        loaded = _load_dotenv_file(env_path)
        uri = (loaded.get("MONGO_URI") or "").strip()
        if uri:
            return uri

    return (os.environ.get("MONGO_URI") or "").strip()


def _norm_text(x: Any) -> str:
    return re.sub(r"\s+", " ", str(x or "").strip()).lower()


def _parse_month_to_int(month: str) -> Optional[int]:
    if not month:
        return None
    m = str(month).strip().lower()
    month_map = {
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
    return month_map.get(m)


def _style_budget_factor(travel_style: str) -> float:
    style = _norm_text(travel_style)
    factors = {
        "budget": 0.7,
        "backpacker": 0.65,
        "balanced": 1.0,
        "comfort": 1.3,
        "luxury": 1.8,
    }
    return float(factors.get(style, 1.0))


def _interest_map_dest_category(interests: Sequence[str], dest_category: str, dest_tags: Sequence[str], dest_popular_for: Sequence[str]) -> float:
    """
    Lightweight interest->destination match.
    Output in [0,1].
    """
    INTEREST_CATEGORY_MAP = {
        "trekking": ["trekking", "adventure", "nature"],
        "adventure": ["adventure", "trekking", "nature"],
        "nature": ["nature", "wildlife", "trekking"],
        "culture": ["cultural", "popular"],
        "food": ["cultural", "popular"],
        "wildlife": ["wildlife", "nature"],
    }
    interests_norm = [_norm_text(i) for i in (interests or []) if _norm_text(i)]
    if not interests_norm:
        return 0.45

    cat = _norm_text(dest_category)
    tags = [_norm_text(t) for t in dest_tags or []]
    pop = [_norm_text(p) for p in dest_popular_for or []]

    hits = 0
    for interest in interests_norm:
        mapped = INTEREST_CATEGORY_MAP.get(interest, [interest])
        mapped_norm = [_norm_text(x) for x in mapped]
        if cat in mapped_norm:
            hits += 1
            continue
        # substring match fallback (because your Mongo tags are sometimes textual)
        if any(interest in t or t in interest for t in tags):
            hits += 1
            continue
        if any(interest in p or p in interest for p in pop):
            hits += 1
            continue
    return hits / max(1, len(interests_norm))


def _cosine_sim_from_tfidf(vec: np.ndarray, mat: np.ndarray) -> float:
    if mat.shape[0] == 0:
        return 0.0
    # vec is shape (1, d), mat is shape (n, d)
    v = vec[0]
    norms = np.linalg.norm(mat, axis=1) * (np.linalg.norm(v) + 1e-12)
    sims = (mat @ v) / (norms + 1e-12)
    return float(np.max(sims)) if sims.size else 0.0


@dataclass
class ExternalQualityEnrichment:
    enabled: bool = True
    match_threshold: float = 0.35


def try_download_csv(urls: Sequence[str], timeout_s: int = 30) -> Optional[pd.DataFrame]:
    headers = {"User-Agent": "Mozilla/5.0"}
    for url in urls:
        try:
            r = requests.get(url, headers=headers, timeout=timeout_s)
            if r.status_code != 200:
                continue
            # Attempt CSV parse
            from io import StringIO

            return pd.read_csv(StringIO(r.text))
        except Exception:
            continue
    return None


def fetch_external_nepal_attraction_dataset() -> Tuple[Optional[pd.DataFrame], Optional[pd.DataFrame], Optional[pd.DataFrame]]:
    """
    Returns (data_df, ratings_df, users_df) from an external Nepal tourist attraction dataset hosted on GitHub.
    """
    # Candidate URLs (repo paths can differ between branches/forks).
    data_urls = [
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/Data.csv",
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/Data/Data.csv",
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/Data/Data%20.csv",
    ]
    ratings_urls = [
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/all_ratings.csv",
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/all_ratings.csv?raw=1",
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/Data/all_ratings.csv",
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/Data/all_ratings.csv?raw=1",
    ]
    users_urls = [
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/users_anonymized.csv",
        "https://raw.githubusercontent.com/Prashamsaaa/Tourist-Attraction-Recommendation-System/main/Data/users_anonymized.csv",
    ]
    data_df = try_download_csv(data_urls)
    ratings_df = try_download_csv(ratings_urls)
    users_df = try_download_csv(users_urls)
    return data_df, ratings_df, users_df


def compute_external_quality_by_dest(
    destinations: List[Dict[str, Any]],
    external_data_df: Optional[pd.DataFrame],
    external_ratings_df: Optional[pd.DataFrame],
    enrichment: ExternalQualityEnrichment,
) -> Dict[str, float]:
    """
    Match external attraction 'Name' to our Destination.name and aggregate average rating.
    Returns map destination_id -> external_avg_rating.
    """
    if not (external_data_df is not None and external_ratings_df is not None):
        return {}

    # Heuristic column detection
    # external_data_df likely contains an attraction name column (e.g., 'Name' or 'attraction_name')
    # external_ratings_df likely contains 'attraction_id' and 'rating'
    # We'll locate the most likely columns by fallback.
    data_cols = {c: _norm_text(c) for c in external_data_df.columns}
    ratings_cols = {c: _norm_text(c) for c in external_ratings_df.columns}

    def find_col(cols_map: Dict[str, str], candidates: Sequence[str]) -> Optional[str]:
        for cand in candidates:
            for orig, norm in cols_map.items():
                if norm == _norm_text(cand):
                    return orig
        # fuzzy contains
        for cand in candidates:
            cn = _norm_text(cand)
            for orig, norm in cols_map.items():
                if cn in norm or norm in cn:
                    return orig
        return None

    ext_name_col = find_col(data_cols, ["name", "attraction", "attraction_name", "place", "tourist_attraction"])
    ext_id_col = find_col(data_cols, ["id", "attraction_id", "attraction", "landmark_id"])

    ext_rating_val_col = find_col(ratings_cols, ["rating", "stars", "score"])
    ext_rating_item_col = find_col(ratings_cols, ["attraction_id", "landmark_id", "item_id", "id"])

    if not all([ext_name_col, ext_id_col, ext_rating_val_col, ext_rating_item_col]):
        return {}

    ext = external_data_df[[ext_name_col, ext_id_col]].dropna().copy()
    ext[ext_name_col] = ext[ext_name_col].astype(str)

    ratings = external_ratings_df[[ext_rating_item_col, ext_rating_val_col]].dropna().copy()
    ratings[ext_rating_item_col] = ratings[ext_rating_item_col]
    ratings[ext_rating_val_col] = pd.to_numeric(ratings[ext_rating_val_col], errors="coerce")
    ratings = ratings.dropna()

    merged = ratings.merge(ext, left_on=ext_rating_item_col, right_on=ext_id_col, how="inner")
    if merged.empty:
        return {}

    avg_by_name = merged.groupby(ext_name_col)[ext_rating_val_col].mean().reset_index()
    ext_names = avg_by_name[ext_name_col].astype(str).tolist()
    ext_scores = avg_by_name[ext_rating_val_col].astype(float).tolist()

    # Build TF-IDF similarity matcher between our destination names and external names.
    # (destination count is small in your app; this is fine)
    dest_names = [str(d.get("name") or "").strip() for d in destinations]
    tfidf = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
    corpus = dest_names + ext_names
    X = tfidf.fit_transform(corpus)
    X_dest = X[: len(dest_names)]
    X_ext = X[len(dest_names) :]

    ext_avg_by_dest_id: Dict[str, float] = {}
    for i, d in enumerate(destinations):
        if not str(d.get("name") or "").strip():
            continue
        sims = (X_dest[i] @ X_ext.T).toarray().flatten()
        if sims.size == 0:
            continue
        best_j = int(np.argmax(sims))
        best_sim = float(sims[best_j])
        if best_sim < enrichment.match_threshold:
            continue
        ext_avg_by_dest_id[str(d.get("_id"))] = float(ext_scores[best_j])
    return ext_avg_by_dest_id


def nasa_monthly_climatology_for_points(
    coords: Sequence[Tuple[float, float]],
    cache_path: Path,
    parameters: Sequence[str] = ("T2M", "PRECTOT"),
) -> Dict[str, Dict[str, float]]:
    """
    Fetch monthly climatology from NASA POWER for each (lat, lon).
    Uses a local JSON cache for re-runs.
    """
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    if cache_path.exists():
        try:
            return json.loads(cache_path.read_text(encoding="utf-8"))
        except Exception:
            pass

    headers = {"User-Agent": "Mozilla/5.0"}
    out: Dict[str, Dict[str, float]] = {}
    for lat, lon in tqdm(coords, desc="NASA POWER monthly climatology"):
        key = f"{round(lat,4)},{round(lon,4)}"
        # Climatology API returns monthly values in keys like "T2M Jan" or similar.
        # We pick only mean temperature and precip-sum proxy per month.
        # This endpoint is free, but rate-limited—cache is required.
        params = ",".join(parameters)
        url = (
            "https://power.larc.nasa.gov/api/temporal/climatology/point"
            f"?parameters={params}&community=RE&longitude={lon}&latitude={lat}&format=JSON"
        )
        try:
            r = requests.get(url, headers=headers, timeout=45)
            if r.status_code != 200:
                continue
            data = r.json()
            props = data.get("properties", {}).get("parameter", {})
            # Flatten month means for T2M and precip total (if available)
            # We'll compute average across all months for stable features, plus month-specific by keys.
            # Month order is Jan..Dec.
            months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
            res: Dict[str, float] = {}
            if "T2M" in parameters:
                # keys like "T2M Jan" or "T2MJAN" can vary; attempt common formats
                for mi, m in enumerate(months, start=1):
                    # best-effort lookup
                    for k in [f"T2M {m}", f"T2M {m.lower()}", f"T2M{m}", f"T2M_{m}"]:
                        if k in props:
                            res[f"T2M_m{mi}"] = float(props[k])
                            break
            if "PRECTOT" in parameters:
                for mi, m in enumerate(months, start=1):
                    for k in [f"PRECTOT {m}", f"PRECTOT{m}", f"PRECTOT_{m}"]:
                        if k in props:
                            res[f"PRECTOT_m{mi}"] = float(props[k])
                            break
            out[key] = res
        except Exception:
            continue
    cache_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--mongo-uri",
        default="",
        help="Mongo URI (falls back to MONGO_URI env, then server/.env)",
    )
    parser.add_argument("--db", default="GhumDhim", help="Mongo DB name")
    parser.add_argument("--output", default="ml/datasets/destination_dataset.csv")
    parser.add_argument("--negatives-per-positive", type=int, default=3)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--use-external-quality", action="store_true", help="Enrich with external attraction ratings quality")
    parser.add_argument("--use-nasa-weather", action="store_true", help="Fetch monthly climatology from NASA POWER for weather features")
    parser.add_argument("--nasa-cache", default="ml/cache/nasa_climatology.json")
    parser.add_argument("--max-destinations", type=int, default=0, help="0 means no limit")
    args = parser.parse_args()

    mongo_uri = resolve_mongo_uri(args.mongo_uri)
    if not mongo_uri:
        tried = ", ".join(str(p) for p in _candidate_server_env_paths())
        print(
            "Missing Mongo URI. Set --mongo-uri, env MONGO_URI, or MONGO_URI in server/.env\n"
            f"Checked: {tried}",
            file=sys.stderr,
        )
        sys.exit(1)
    print(f"Using Mongo URI from {'CLI' if args.mongo_uri else 'env/server/.env'}")

    random.seed(args.seed)
    np.random.seed(args.seed)

    client = MongoClient(mongo_uri)
    db = client[args.db]

    Destination = db["destinations"]
    User = db["users"]
    Trip = db["trips"]
    Review = db["reviews"]
    Wishlist = db["wishlists"]

    destinations = list(Destination.find({}))
    if args.max_destinations and len(destinations) > args.max_destinations:
        destinations = destinations[: args.max_destinations]

    # Build quick index
    dest_by_id = {
        str(d["_id"]): d
        for d in destinations
        if d.get("_id") is not None
    }

    # Fetch latest trip/prefs per user
    user_latest_trip: Dict[str, Dict[str, Any]] = {}
    for t in Trip.find({}).sort("updatedAt", -1).limit(5000):
        uid = str(t["tourist"])
        if uid not in user_latest_trip:
            user_latest_trip[uid] = t.get("prefs") or {}

    # Labels: wishlist positives and destination reviews
    positives_by_user: Dict[str, Dict[str, float]] = defaultdict(dict)  # userId -> destId -> y_rating

    # Wishlist positives
    for w in Wishlist.find({"items.itemType": "destination"}):
        uid = str(w["tourist"])
        for item in w.get("items") or []:
            if item.get("itemType") != "destination":
                continue
            dest_id = str(item.get("itemId"))
            # Treat wishlist as a strong positive signal (y_like=1 when threshold is 4)
            positives_by_user[uid][dest_id] = max(positives_by_user[uid].get(dest_id, 0), 4.0)

    # Reviews positives with real rating
    for r in Review.find({"targetType": "destination"}):
        uid = str(r["tourist"])
        dest_id = str(r["targetId"])
        rating = float(r.get("rating") or 0)
        if rating <= 0:
            continue
        positives_by_user[uid][dest_id] = max(positives_by_user[uid].get(dest_id, 0), rating)

    # Build TF-IDF for destination text similarity features (content-based)
    def dest_text(d: Dict[str, Any]) -> str:
        return " ".join(
            [
                d.get("name") or "",
                d.get("tagline") or "",
                d.get("description") or "",
                d.get("about") or "",
                d.get("category") or "",
                " ".join(d.get("tags") or []),
                " ".join(d.get("popularFor") or []),
            ]
        )

    dest_corpus = [dest_text(d) for d in destinations]
    tfidf = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
    X_dest = tfidf.fit_transform(dest_corpus)

    # External quality enrichment (optional)
    external_quality_by_dest: Dict[str, float] = {}
    if args.use_external_quality:
        data_df, ratings_df, _ = fetch_external_nepal_attraction_dataset()
        external_quality_by_dest = compute_external_quality_by_dest(
            destinations=destinations,
            external_data_df=data_df,
            external_ratings_df=ratings_df,
            enrichment=ExternalQualityEnrichment(enabled=True),
        )

    # Weather (NASA monthly climatology) optional
    nasa_cache_path = Path(args.nasa_cache)
    nasa_weather_by_coord: Dict[str, Dict[str, float]] = {}
    if args.use_nasa_weather:
        coords = []
        for d in destinations:
            lat = d.get("latitude")
            lon = d.get("longitude")
            if lat is None or lon is None:
                continue
            try:
                coords.append((float(lat), float(lon)))
            except Exception:
                continue
        # de-dup coords
        coords_unique = list(dict.fromkeys([(_lat, _lon) for _lat, _lon in coords]))
        nasa_weather_by_coord = nasa_monthly_climatology_for_points(
            coords_unique, cache_path=nasa_cache_path
        )
    else:
        nasa_weather_by_coord = {}

    # Create negative sampling pool
    all_dest_ids = [str(d["_id"]) for d in destinations if d.get("_id") is not None]
    if not all_dest_ids:
        print("No destinations found")
        sys.exit(1)

    rows: List[Dict[str, Any]] = []
    for user_id, pos_map in tqdm(positives_by_user.items(), desc="Building samples"):
        try:
            user_doc = User.find_one({"_id": ObjectId(user_id)})
        except Exception:
            user_doc = None
        interests = (user_doc.get("interests") if user_doc else []) or []
        travel_style = user_doc.get("travelStyle") if user_doc else ""

        latest_trip_prefs = user_latest_trip.get(user_id) or {}
        month = latest_trip_prefs.get("month") or ""
        budget = float(latest_trip_prefs.get("budget") or 0)
        days = int(latest_trip_prefs.get("days") or 7)

        month_int = _parse_month_to_int(month) or None

        # Build user interest text for TF-IDF similarity
        user_interest_text = " ".join([str(i) for i in interests])
        user_vec = tfidf.transform([user_interest_text])

        for dest_id, rating in pos_map.items():
            if dest_id not in dest_by_id:
                continue
            d = dest_by_id[dest_id]

            # Features
            dest_idx = None
            # Find index of destination in arrays
            # (small dataset => linear search is ok)
            for idx, dd in enumerate(destinations):
                if str(dd["_id"]) == dest_id:
                    dest_idx = idx
                    break
            if dest_idx is None:
                continue

            sim = float(X_dest[dest_idx].multiply(user_vec).sum())  # rough cosine proxy

            est_daily = float(d.get("estimatedDailyBudget") or 5000)
            style_factor = _style_budget_factor(travel_style)
            trip_cost_est = est_daily * max(1, days) * style_factor
            if budget > 0 and trip_cost_est > 0:
                budget_ratio = budget / trip_cost_est
                budget_fit = float(np.clip((budget_ratio - 0.6) / (1.6 - 0.6), 0.0, 1.0))
            else:
                budget_fit = 0.55

            best_months = d.get("bestMonths") or []
            if month_int and best_months:
                season_fit = 1.0 if int(month_int) in [int(x) for x in best_months] else 0.0
            elif month_int and not best_months:
                season_fit = 0.5
            else:
                season_fit = 0.5

            rating_val = float(rating or 0)
            y_like = 1 if rating_val >= 4 else 0

            dest_tags = d.get("tags") or []
            dest_popular_for = d.get("popularFor") or []
            interest_fit = _interest_map_dest_category(interests, d.get("category") or "", dest_tags, dest_popular_for)

            quality = float(d.get("rating") or 4.7)
            review_count = float(d.get("reviewCount") or 120)
            quality_comp = 0.7 * quality / 5.0 + 0.3 * (
                math.log1p(review_count) / math.log1p(5000)
            )

            popularity = 1.0 if bool(d.get("isPopular")) else 0.0
            external_quality = float(external_quality_by_dest.get(dest_id, np.nan)) if external_quality_by_dest else np.nan

            # Weather features (optional)
            weather_temp = np.nan
            weather_precip = np.nan
            if args.use_nasa_weather and month_int and d.get("latitude") is not None and d.get("longitude") is not None:
                lat = float(d["latitude"])
                lon = float(d["longitude"])
                coord_key = f"{round(lat,4)},{round(lon,4)}"
                params = nasa_weather_by_coord.get(coord_key) or {}
                weather_temp = params.get(f"T2M_m{month_int}", np.nan)
                weather_precip = params.get(f"PRECTOT_m{month_int}", np.nan)

            rows.append(
                {
                    "user_id": user_id,
                    "destination_id": dest_id,
                    "month": month,
                    "budget": budget,
                    "days": days,
                    "travel_style": travel_style or "",
                    "interest_fit": interest_fit,
                    "tfidf_sim": sim,
                    "budget_fit": budget_fit,
                    "season_fit": season_fit,
                    "quality_comp": quality_comp,
                    "popularity": popularity,
                    "external_quality": external_quality,
                    "nasa_temp": weather_temp,
                    "nasa_precip": weather_precip,
                    "y_rating": rating_val,
                    "y_like": y_like,
                }
            )

        # Negative sampling
        pos_dest_ids = set(pos_map.keys())
        neg_pool = [d_id for d_id in all_dest_ids if d_id not in pos_dest_ids]
        if not neg_pool:
            continue
        neg_count = min(args.negatives_per_positive * len(pos_dest_ids), len(neg_pool))
        sampled = random.sample(neg_pool, neg_count) if neg_count > 0 else []
        for dest_id in sampled:
            d = dest_by_id.get(dest_id)
            if not d:
                continue
            # Same feature computation as positive (simplified: reuse season/budget/quality)
            dest_idx = None
            for idx, dd in enumerate(destinations):
                if str(dd["_id"]) == dest_id:
                    dest_idx = idx
                    break
            if dest_idx is None:
                continue
            sim = float(X_dest[dest_idx].multiply(tfidf.transform([user_interest_text])).sum())
            est_daily = float(d.get("estimatedDailyBudget") or 5000)
            style_factor = _style_budget_factor(travel_style)
            trip_cost_est = est_daily * max(1, days) * style_factor
            if budget > 0 and trip_cost_est > 0:
                budget_ratio = budget / trip_cost_est
                budget_fit = float(np.clip((budget_ratio - 0.6) / (1.6 - 0.6), 0.0, 1.0))
            else:
                budget_fit = 0.55
            best_months = d.get("bestMonths") or []
            if month_int and best_months:
                season_fit = 1.0 if int(month_int) in [int(x) for x in best_months] else 0.0
            else:
                season_fit = 0.5

            dest_tags = d.get("tags") or []
            dest_popular_for = d.get("popularFor") or []
            interest_fit = _interest_map_dest_category(interests, d.get("category") or "", dest_tags, dest_popular_for)

            rating_val = 0.0
            y_like = 0

            quality = float(d.get("rating") or 4.7)
            review_count = float(d.get("reviewCount") or 120)
            quality_comp = 0.7 * quality / 5.0 + 0.3 * (
                math.log1p(review_count) / math.log1p(5000)
            )
            popularity = 1.0 if bool(d.get("isPopular")) else 0.0
            external_quality = float(external_quality_by_dest.get(dest_id, np.nan)) if external_quality_by_dest else np.nan
            weather_temp = np.nan
            weather_precip = np.nan
            if args.use_nasa_weather and month_int and d.get("latitude") is not None and d.get("longitude") is not None:
                lat = float(d["latitude"])
                lon = float(d["longitude"])
                coord_key = f"{round(lat,4)},{round(lon,4)}"
                params = nasa_weather_by_coord.get(coord_key) or {}
                weather_temp = params.get(f"T2M_m{month_int}", np.nan)
                weather_precip = params.get(f"PRECTOT_m{month_int}", np.nan)

            rows.append(
                {
                    "user_id": user_id,
                    "destination_id": dest_id,
                    "month": month,
                    "budget": budget,
                    "days": days,
                    "travel_style": travel_style or "",
                    "interest_fit": interest_fit,
                    "tfidf_sim": sim,
                    "budget_fit": budget_fit,
                    "season_fit": season_fit,
                    "quality_comp": quality_comp,
                    "popularity": popularity,
                    "external_quality": external_quality,
                    "nasa_temp": weather_temp,
                    "nasa_precip": weather_precip,
                    "y_rating": rating_val,
                    "y_like": y_like,
                }
            )

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df = pd.DataFrame(rows)
    df.to_csv(out_path, index=False, quoting=csv.QUOTE_MINIMAL)
    print(f"Wrote dataset with {len(df)} rows to: {out_path}")


if __name__ == "__main__":
    main()

