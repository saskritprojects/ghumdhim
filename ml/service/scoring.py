"""Rank listing items using rule scores + trained logistic models."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from .features import FEATURE_BUILDERS, build_explanation, rule_score
from .models_loader import blend_score, load_model, predict_probability


def score_items(
    entity: str,
    items: List[Dict[str, Any]],
    prefs: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    prefs = prefs or {}
    builder = FEATURE_BUILDERS.get(entity)
    if not builder:
        return {
            "ok": False,
            "error": f"Unsupported entity '{entity}'",
            "results": [],
        }

    ml_active = bool(load_model(entity))
    results: List[Dict[str, Any]] = []

    for item in items:
        item_id = str(item.get("id") or item.get("_id") or "")
        available = bool(item.get("available"))
        features = builder(item, prefs)
        rule = rule_score(entity, features, available=available)
        ml_prob = predict_probability(entity, features)
        score = blend_score(rule, ml_prob)
        results.append(
            {
                "id": item_id,
                "score": score,
                "ruleScore": int(round(rule)),
                "mlProbability": round(ml_prob, 4) if ml_prob is not None else None,
                "mlActive": ml_active,
                "features": features,
                "explanation": build_explanation(entity, item, features, ml_active),
            }
        )

    results.sort(key=lambda r: r["score"], reverse=True)
    return {
        "ok": True,
        "provider": "python-ml",
        "entity": entity,
        "mlActive": ml_active,
        "count": len(results),
        "results": results,
    }


def predict_from_features(
    entity: str, features_list: List[Dict[str, Any]]
) -> Dict[str, Any]:
    ml_active = bool(load_model(entity))
    results = []
    for idx, features in enumerate(features_list):
        ml_prob = predict_probability(entity, features or {})
        results.append(
            {
                "index": idx,
                "id": str((features or {}).get("id") or idx),
                "mlProbability": round(ml_prob, 4) if ml_prob is not None else None,
                "mlActive": ml_active,
            }
        )
    return {
        "ok": True,
        "provider": "python-ml",
        "entity": entity,
        "mlActive": ml_active,
        "results": results,
    }
