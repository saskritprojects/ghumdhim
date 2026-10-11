"""
Train hotel / guide / activity y_like classifiers and export JSON weights for Node.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ENTITY_FEATURES = {
    "hotel": [
        "price_fit",
        "quality_comp",
        "stars_norm",
        "style_fit",
        "featured",
        "verified",
    ],
    "guide": [
        "interest_fit",
        "budget_fit",
        "quality_comp",
        "experience_norm",
        "top_rated",
        "verified",
    ],
    "activity": [
        "category_fit",
        "difficulty_fit",
        "duration_fit",
        "price_fit",
        "quality_comp",
        "popularity",
    ],
}

ENTITY_PATHS = {
    "hotel": {
        "input": "ml/datasets/hotel_dataset.csv",
        "model": "ml/models/hotel_classifier.joblib",
        "json": "ml/models/hotel_classifier.json",
        "metrics": "ml/models/hotel_classifier_metrics.json",
    },
    "guide": {
        "input": "ml/datasets/guide_dataset.csv",
        "model": "ml/models/guide_classifier.joblib",
        "json": "ml/models/guide_classifier.json",
        "metrics": "ml/models/guide_classifier_metrics.json",
    },
    "activity": {
        "input": "ml/datasets/activity_dataset.csv",
        "model": "ml/models/activity_classifier.joblib",
        "json": "ml/models/activity_classifier.json",
        "metrics": "ml/models/activity_classifier_metrics.json",
    },
}


def prepare_xy(df: pd.DataFrame, feature_cols: List[str]) -> Tuple[pd.DataFrame, np.ndarray, List[str]]:
    X = df.reindex(columns=feature_cols)
    active = [c for c in feature_cols if X[c].notna().any()]
    X = X[active]
    y = df["y_like"].astype(int).to_numpy()
    return X, y, active


def export_json_weights(pipeline: Pipeline, feature_names: List[str], metrics: Dict[str, Any], out_path: Path) -> None:
    clf = pipeline.named_steps["clf"]
    imputer = pipeline.named_steps["imputer"]
    scaler = pipeline.named_steps["scaler"]
    coef = clf.coef_[0]
    abs_coef = np.abs(coef)
    weight_sum = float(abs_coef.sum()) or 1.0
    payload = {
        "model_type": "logistic_regression",
        "target": "y_like",
        "feature_names": feature_names,
        "intercept": float(clf.intercept_[0]),
        "coefficients": coef.tolist(),
        "imputer_means": [None if (v != v) else float(v) for v in imputer.statistics_.tolist()],
        "scaler_means": [None if (v != v) else float(v) for v in scaler.mean_.tolist()],
        "scaler_scales": [None if (v != v) else float(v) for v in scaler.scale_.tolist()],
        "normalized_feature_weights": dict(
            zip(feature_names, [round(float(w), 4) for w in (abs_coef / weight_sum)])
        ),
        "metrics": metrics,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def train_one(entity: str, seed: int = 42, C: float = 1.0) -> None:
    paths = ENTITY_PATHS[entity]
    feature_cols = ENTITY_FEATURES[entity]
    path = Path(paths["input"])
    if not path.exists():
        print(f"Missing dataset: {path}", file=sys.stderr)
        sys.exit(1)
    df = pd.read_csv(path)
    if df.empty or "y_like" not in df.columns:
        print(f"Empty/invalid dataset for {entity}", file=sys.stderr)
        sys.exit(1)

    X, y, active = prepare_xy(df, feature_cols)
    pos, neg = int((y == 1).sum()), int((y == 0).sum())
    print(f"[{entity}] samples={len(y)} pos={pos} neg={neg} features={active}")
    if pos < 2 or neg < 2:
        print(f"[{entity}] not enough labels", file=sys.stderr)
        sys.exit(1)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=seed, stratify=y
    )
    pipeline = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            (
                "clf",
                LogisticRegression(
                    C=C, max_iter=2000, class_weight="balanced", random_state=seed
                ),
            ),
        ]
    )
    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)
    y_prob = pipeline.predict_proba(X_test)[:, 1]
    metrics = {
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4)
        if len(np.unique(y_test)) > 1
        else None,
        "classification_report": classification_report(
            y_test, y_pred, zero_division=0, output_dict=True
        ),
    }
    joblib.dump(pipeline, paths["model"])
    export_json_weights(pipeline, active, metrics, Path(paths["json"]))
    Path(paths["metrics"]).write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(f"[{entity}] accuracy={metrics['accuracy']} f1={metrics['f1']} roc_auc={metrics['roc_auc']}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--entities", default="hotel,guide,activity")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    for entity in [e.strip() for e in args.entities.split(",") if e.strip()]:
        if entity not in ENTITY_FEATURES:
            print(f"Unknown entity: {entity}", file=sys.stderr)
            continue
        train_one(entity, seed=args.seed)


if __name__ == "__main__":
    main()
