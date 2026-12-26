"""
Build hotel / guide / activity training datasets from Mongo labels.
Loads MONGO_URI from env or server/.env.
"""

from __future__ import annotations

import argparse
import csv
import math
import os
import random
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List, Sequence

import numpy as np
import pandas as pd
from bson import ObjectId
from pymongo import MongoClient

try:
    from tqdm import tqdm
except Exception:  # pragma: no cover
    tqdm = lambda x, **_: x  # type: ignore


def _repo_root() -> Path:
    return Path(__file__).resolve().parents[2]


def _load_dotenv(path: Path) -> Dict[str, str]:
    values: Dict[str, str] = {}
    if not path.exists():
        return values
    for raw in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip().lstrip("\ufeff")
        value = value.strip().strip('"').strip("'")
        if key:
            values[key] = value
            if key not in os.environ or not str(os.environ.get(key) or "").strip():
                os.environ[key] = value
    return values


def resolve_mongo_uri(cli_uri: str = "") -> str:
    if cli_uri.strip():
        return cli_uri.strip()
    env_uri = (os.environ.get("MONGO_URI") or "").strip()
    if env_uri:
        return env_uri
    loaded = _load_dotenv(_repo_root() / "server" / ".env")
    return (loaded.get("MONGO_URI") or os.environ.get("MONGO_URI") or "").strip()


def _norm(x: Any) -> str:
    return str(x or "").strip().lower()


def _quality(rating: float, review_count: float) -> float:
    return 0.7 * (float(rating or 4) / 5.0) + 0.3 * (
        math.log1p(float(review_count or 0)) / math.log1p(5000)
    )


def _style_factor(style: str) -> float:
    return {
        "budget": 0.7,
        "backpacker": 0.65,
        "balanced": 1.0,
        "comfort": 1.3,
        "luxury": 1.8,
    }.get(_norm(style), 1.0)


INTEREST_TO_SPEC = {
    "trekking": "trekking",
    "adventure": "adventure",
    "nature": "adventure",
    "wildlife": "wildlife",
    "culture": "cultural",
    "food": "cultural",
    "photography": "photography",
}

INTEREST_TO_ACT = {
    "trekking": ["adventure", "outdoor"],
    "adventure": ["adventure", "outdoor"],
    "nature": ["outdoor", "wildlife"],
    "culture": ["culture", "food & drink"],
    "food": ["culture", "food & drink"],
    "wildlife": ["wildlife", "outdoor"],
    "photography": ["photography"],
}


def hotel_features(h: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, float]:
    budget = float(prefs.get("budget") or 0)
    days = int(prefs.get("days") or 0)
    price = float(h.get("pricePerNight") or 0)
    style = _norm(prefs.get("travelStyle") or "balanced")
    style_f = _style_factor(style)
    price_fit = 0.55
    if budget > 0 and price > 0:
        share = (price * days * style_f) / budget
        price_fit = float(np.clip(1.2 - share, 0, 1))
    stars = float(h.get("stars") or 0)
    if not (stars > 0):
        style_fit = 0.5
    elif style == "luxury":
        style_fit = 1.0 if stars >= 4 else 0.3
    elif style in {"budget", "backpacker"}:
        style_fit = 1.0 if stars <= 3 else 0.4
    else:
        style_fit = 0.9 if 3 <= stars <= 4 else 0.6
    return {
        "price_fit": price_fit,
        "quality_comp": _quality(h.get("rating"), h.get("reviewCount")),
        "stars_norm": stars / 5.0,
        "style_fit": style_fit,
        "featured": 1.0 if h.get("isFeatured") else 0.0,
        "verified": 1.0 if h.get("verified") else 0.0,
    }


def guide_features(g: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, float]:
    interests = [_norm(i) for i in (prefs.get("interests") or []) if _norm(i)]
    spec = _norm(g.get("specialization"))
    interest_fit = 0.45
    if interests:
        hits = 0
        for i in interests:
            mapped = INTEREST_TO_SPEC.get(i, i)
            if mapped in spec or spec in mapped:
                hits += 1
        interest_fit = hits / len(interests)
    budget = float(prefs.get("budget") or 0)
    days = int(prefs.get("days") or 0)
    rate = float(g.get("dailyRate") or 0)
    budget_fit = 0.55
    if budget > 0 and rate > 0:
        ratio = (budget / days) / rate
        budget_fit = float(np.clip((ratio - 0.6) / 1.0, 0, 1))
    years = float(g.get("experienceYears") or 0)
    return {
        "interest_fit": interest_fit,
        "budget_fit": budget_fit,
        "quality_comp": _quality(g.get("rating"), g.get("reviewCount")),
        "experience_norm": min(1.0, years / 15.0),
        "top_rated": 1.0 if g.get("isTopRated") else 0.0,
        "verified": 1.0 if g.get("verified") else 0.0,
    }


def activity_features(a: Dict[str, Any], prefs: Dict[str, Any]) -> Dict[str, float]:
    interests = [_norm(i) for i in (prefs.get("interests") or []) if _norm(i)]
    cat = _norm(a.get("category"))
    category_fit = 0.45
    if interests:
        hits = 0
        for i in interests:
            mapped = [_norm(x) for x in INTEREST_TO_ACT.get(i, [i])]
            if cat in mapped:
                hits += 1
        category_fit = hits / len(interests)
    budget = float(prefs.get("budget") or 0)
    days = max(1, int(prefs.get("days") or 1))
    budget_per_day = budget / days if budget > 0 else 0
    price = float(a.get("price") or 0)
    price_fit = 0.55
    if budget_per_day > 0 and price > 0:
        ratio = budget_per_day / price
        price_fit = float(np.clip((ratio - 0.6) / 1.0, 0, 1))
    hours = float(a.get("durationHours") or 0)
    duration_fit = 0.5
    if hours:
        if days <= 4:
            duration_fit = 1.0 if hours <= 3 else 0.75 if hours <= 6 else 0.25
        elif days <= 8:
            duration_fit = 0.9 if hours <= 6 else 0.7 if hours <= 12 else 0.4
        else:
            duration_fit = 0.65
    preferred = _norm(prefs.get("preferredDifficulty"))
    difficulty_fit = 0.5
    if preferred:
        difficulty_fit = 1.0 if preferred == _norm(a.get("difficulty")) else 0.0
    return {
        "category_fit": category_fit,
        "difficulty_fit": difficulty_fit,
        "duration_fit": duration_fit,
        "price_fit": price_fit,
        "quality_comp": _quality(a.get("rating"), a.get("reviewCount")),
        "popularity": 1.0 if a.get("isPopular") else 0.0,
    }


ENTITY_CONFIG = {
    "hotel": {
        "collection": "hotels",
        "item_type": "hotel",
        "target_type": "hotel",
        "features_fn": hotel_features,
        "output": "ml/datasets/hotel_dataset.csv",
    },
    "guide": {
        "collection": "guides",
        "item_type": "guide",
        "target_type": "guide",
        "features_fn": guide_features,
        "output": "ml/datasets/guide_dataset.csv",
    },
    "activity": {
        "collection": "activities",
        "item_type": "activity",
        "target_type": "activity",
        "features_fn": activity_features,
        "output": "ml/datasets/activity_dataset.csv",
    },
}


def build_entity(db, entity: str, negatives_per_positive: int, seed: int) -> pd.DataFrame:
    cfg = ENTITY_CONFIG[entity]
    items = list(db[cfg["collection"]].find({}))
    by_id = {str(d["_id"]): d for d in items if d.get("_id") is not None}
    all_ids = list(by_id.keys())
    if not all_ids:
        return pd.DataFrame()

    positives_by_user: Dict[str, Dict[str, float]] = defaultdict(dict)
    for w in db["wishlists"].find({"items.itemType": cfg["item_type"]}):
        uid = str(w["tourist"])
        for item in w.get("items") or []:
            if item.get("itemType") != cfg["item_type"]:
                continue
            positives_by_user[uid][str(item.get("itemId"))] = max(
                positives_by_user[uid].get(str(item.get("itemId")), 0), 4.0
            )

    for r in db["reviews"].find({"targetType": cfg["target_type"]}):
        uid = str(r["tourist"])
        tid = str(r["targetId"])
        rating = float(r.get("rating") or 0)
        if rating > 0:
            positives_by_user[uid][tid] = max(positives_by_user[uid].get(tid, 0), rating)

    rows: List[Dict[str, Any]] = []
    random.seed(seed)
    for user_id, pos_map in tqdm(positives_by_user.items(), desc=f"Building {entity}"):
        try:
            user_doc = db["users"].find_one({"_id": ObjectId(user_id)})
        except Exception:
            user_doc = None
        prefs = {
            "interests": (user_doc or {}).get("interests") or [],
            "travelStyle": (user_doc or {}).get("travelStyle") or "balanced",
            "budget": 120000,
            "days": 7,
        }

        for item_id, rating in pos_map.items():
            item = by_id.get(item_id)
            if not item:
                continue
            feats = cfg["features_fn"](item, prefs)
            rows.append(
                {
                    "user_id": user_id,
                    "item_id": item_id,
                    **feats,
                    "y_rating": float(rating),
                    "y_like": 1 if float(rating) >= 4 else 0,
                }
            )

        pos_ids = set(pos_map.keys())
        neg_pool = [i for i in all_ids if i not in pos_ids]
        neg_count = min(negatives_per_positive * max(1, len(pos_ids)), len(neg_pool))
        for item_id in random.sample(neg_pool, neg_count) if neg_count else []:
            item = by_id[item_id]
            feats = cfg["features_fn"](item, prefs)
            rows.append(
                {
                    "user_id": user_id,
                    "item_id": item_id,
                    **feats,
                    "y_rating": 0.0,
                    "y_like": 0,
                }
            )

    return pd.DataFrame(rows)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mongo-uri", default="")
    parser.add_argument("--db", default="GhumDhim")
    parser.add_argument(
        "--entities",
        default="hotel,guide,activity",
        help="Comma-separated: hotel,guide,activity",
    )
    parser.add_argument("--negatives-per-positive", type=int, default=3)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    mongo_uri = resolve_mongo_uri(args.mongo_uri)
    if not mongo_uri:
        print("Missing Mongo URI (server/.env MONGO_URI)", file=sys.stderr)
        sys.exit(1)

    client = MongoClient(mongo_uri)
    db = client[args.db]
    for entity in [e.strip() for e in args.entities.split(",") if e.strip()]:
        if entity not in ENTITY_CONFIG:
            print(f"Unknown entity: {entity}", file=sys.stderr)
            continue
        df = build_entity(db, entity, args.negatives_per_positive, args.seed)
        out = Path(ENTITY_CONFIG[entity]["output"])
        out.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(out, index=False, quoting=csv.QUOTE_MINIMAL)
        print(f"Wrote {len(df)} rows -> {out}")


if __name__ == "__main__":
    main()
