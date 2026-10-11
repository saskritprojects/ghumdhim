"""Load exported logistic-regression JSON weights from ml/models/."""

from __future__ import annotations

import json
import math
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

MODELS_DIR = Path(__file__).resolve().parents[1] / "models"

MODEL_FILES = {
    "destination": "destination_classifier.json",
    "hotel": "hotel_classifier.json",
    "guide": "guide_classifier.json",
    "activity": "activity_classifier.json",
}


def _sigmoid(z: float) -> float:
    if z >= 0:
        exp_neg = math.exp(-z)
        return 1.0 / (1.0 + exp_neg)
    exp_pos = math.exp(z)
    return exp_pos / (1.0 + exp_pos)


@lru_cache(maxsize=8)
def load_model(entity: str) -> Optional[Dict[str, Any]]:
    filename = MODEL_FILES.get(entity)
    if not filename:
        return None
    path = MODELS_DIR / filename
    if not path.exists():
        return None
    try:
        model = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None
    names = model.get("feature_names") or []
    coef = model.get("coefficients") or []
    if not names or len(names) != len(coef):
        return None
    return model


def model_status() -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for entity in MODEL_FILES:
        model = load_model(entity)
        out[entity] = {
            "loaded": bool(model),
            "path": str(MODELS_DIR / MODEL_FILES[entity]),
            "features": (model or {}).get("feature_names") or [],
            "metrics": (model or {}).get("metrics") or {},
        }
    return out


def predict_probability(entity: str, features: Dict[str, Any]) -> Optional[float]:
    model = load_model(entity)
    if not model:
        return None

    names: List[str] = model["feature_names"]
    imputer = model.get("imputer_means") or [0.0] * len(names)
    scaler_means = model.get("scaler_means") or [0.0] * len(names)
    scaler_scales = model.get("scaler_scales") or [1.0] * len(names)
    coef = model["coefficients"]
    intercept = float(model.get("intercept") or 0.0)

    z = intercept
    for i, name in enumerate(names):
        value = features.get(name)
        if value is None:
            try:
                value = float("nan")
            except Exception:
                value = None
        try:
            num = float(value)  # type: ignore[arg-type]
        except (TypeError, ValueError):
            num = float("nan")
        if math.isnan(num):
            num = float(imputer[i] if imputer[i] is not None else 0.0)
        scale = float(scaler_scales[i] or 1.0)
        mean = float(scaler_means[i] or 0.0)
        scaled = (num - mean) / scale
        z += float(coef[i]) * scaled

    return _sigmoid(z)


def blend_score(rule_score: float, ml_prob: Optional[float], ml_weight: float = 0.7) -> int:
    rule = max(0.0, min(100.0, float(rule_score)))
    if ml_prob is None:
        return int(round(rule))
    ml_score = float(ml_prob) * 100.0
    blended = ml_score * ml_weight + rule * (1.0 - ml_weight)
    return int(round(max(0.0, min(100.0, blended))))
