"""
Train a destination preference classifier (y_like) from destination_dataset.csv.

Uses LogisticRegression on engineered features — best fit for wishlist + review labels
with negative sampling (binary "would user like this destination?").

Outputs:
  - ml/models/destination_classifier.joblib  (full sklearn pipeline)
  - ml/models/destination_classifier.json    (weights for Node.js / thesis tables)
  - ml/models/destination_classifier_metrics.json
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

FEATURE_COLUMNS: List[str] = [
    "interest_fit",
    "tfidf_sim",
    "budget_fit",
    "season_fit",
    "quality_comp",
    "popularity",
    "external_quality",
    "nasa_temp",
    "nasa_precip",
]

TARGET_COLUMN = "y_like"


def load_dataset(path: Path) -> pd.DataFrame:
    if not path.exists():
        print(f"Dataset not found: {path}", file=sys.stderr)
        print("Run build_destination_dataset.py first.", file=sys.stderr)
        sys.exit(1)

    df = pd.read_csv(path)
    if df.empty:
        print("Dataset is empty — need Mongo labels (wishlist/reviews).", file=sys.stderr)
        sys.exit(1)
    if TARGET_COLUMN not in df.columns:
        print(f"Missing target column: {TARGET_COLUMN}", file=sys.stderr)
        sys.exit(1)
    return df


def prepare_xy(df: pd.DataFrame) -> Tuple[pd.DataFrame, np.ndarray, List[str]]:
    available = [c for c in FEATURE_COLUMNS if c in df.columns]
    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        print(f"Warning: missing feature columns (filled with NaN): {missing}")

    X = df.reindex(columns=FEATURE_COLUMNS)
    active = [c for c in FEATURE_COLUMNS if X[c].notna().any()]
    dropped = [c for c in FEATURE_COLUMNS if c not in active]
    if dropped:
        print(f"Dropping all-null feature columns: {dropped}")
    X = X[active]
    y = df[TARGET_COLUMN].astype(int).to_numpy()
    return X, y, active


def precision_at_k(y_true: np.ndarray, y_prob: np.ndarray, k: int = 5) -> float:
    """Mean precision@k over users when user_id is unavailable — global top-k proxy."""
    order = np.argsort(-y_prob)
    top = order[:k]
    if len(top) == 0:
        return 0.0
    return float(np.mean(y_true[top]))


def export_json_weights(
    pipeline: Pipeline,
    feature_names: List[str],
    metrics: Dict[str, Any],
    out_path: Path,
) -> None:
    clf: LogisticRegression = pipeline.named_steps["clf"]
    imputer: SimpleImputer = pipeline.named_steps["imputer"]
    scaler: StandardScaler = pipeline.named_steps["scaler"]

    # Decision function: z = intercept + sum(coef_i * scaled(x_i))
    # scaled(x_i) = (x_i - mean_i) / scale_i  (scale=0 -> treated as 1 in sklearn)
    coef = clf.coef_[0]
    intercept = float(clf.intercept_[0])
    means = imputer.statistics_.tolist()
    scaler_means = scaler.mean_.tolist()
    scales = scaler.scale_.tolist()

    abs_coef = np.abs(coef)
    weight_sum = float(abs_coef.sum()) or 1.0
    normalized_weights = (abs_coef / weight_sum).tolist()

    payload = {
        "model_type": "logistic_regression",
        "target": TARGET_COLUMN,
        "feature_names": feature_names,
        "intercept": intercept,
        "coefficients": coef.tolist(),
        "imputer_means": [None if (v != v) else v for v in means],
        "scaler_means": [None if (v != v) else v for v in scaler_means],
        "scaler_scales": [None if (v != v) else v for v in scales],
        "normalized_feature_weights": dict(
            zip(feature_names, [round(w, 4) for w in normalized_weights])
        ),
        "metrics": metrics,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Train destination y_like classifier")
    parser.add_argument(
        "--input",
        default="ml/datasets/destination_dataset.csv",
        help="CSV from build_destination_dataset.py",
    )
    parser.add_argument(
        "--model-out",
        default="ml/models/destination_classifier.joblib",
    )
    parser.add_argument(
        "--json-out",
        default="ml/models/destination_classifier.json",
    )
    parser.add_argument(
        "--metrics-out",
        default="ml/models/destination_classifier_metrics.json",
    )
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--C", type=float, default=1.0, help="LogisticRegression regularization")
    args = parser.parse_args()

    df = load_dataset(Path(args.input))
    X, y, feature_names = prepare_xy(df)

    pos = int((y == 1).sum())
    neg = int((y == 0).sum())
    print(f"Samples: {len(y)} (positive={pos}, negative={neg})")

    if pos < 2 or neg < 2:
        print(
            "Need at least 2 positive and 2 negative samples. "
            "Seed more wishlist/reviews or lower --negatives-per-positive.",
            file=sys.stderr,
        )
        sys.exit(1)

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=args.test_size,
        random_state=args.seed,
        stratify=y if min(pos, neg) >= 2 else None,
    )

    pipeline = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            (
                "clf",
                LogisticRegression(
                    C=args.C,
                    max_iter=2000,
                    class_weight="balanced",
                    random_state=args.seed,
                ),
            ),
        ]
    )

    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)
    y_prob = pipeline.predict_proba(X_test)[:, 1]

    metrics: Dict[str, Any] = {
        "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
        "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4)
        if len(np.unique(y_test)) > 1
        else None,
        "precision_at_5": round(precision_at_k(y_test, y_prob, k=5), 4),
        "train_size": int(len(y_train)),
        "test_size": int(len(y_test)),
        "positive_rate_train": round(float(y_train.mean()), 4),
        "classification_report": classification_report(
            y_test, y_pred, zero_division=0, output_dict=True
        ),
    }

    model_path = Path(args.model_out)
    json_path = Path(args.json_out)
    metrics_path = Path(args.metrics_out)

    model_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, model_path)
    export_json_weights(pipeline, feature_names, metrics, json_path)
    metrics_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    print(f"Saved model: {model_path}")
    print(f"Saved weights JSON: {json_path}")
    print(f"Metrics: accuracy={metrics['accuracy']}, f1={metrics['f1']}, roc_auc={metrics['roc_auc']}")


if __name__ == "__main__":
    main()
