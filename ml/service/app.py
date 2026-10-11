"""
GhumDhim Python recommendation microservice.

Run from repo root:
  uvicorn ml.service.app:app --reload --port 8001

Or:
  npm run ml:serve
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .models_loader import model_status
from .scoring import predict_from_features, score_items

Entity = Literal["destination", "hotel", "guide", "activity"]

STATIC_DIR = Path(__file__).resolve().parent / "static"
INDEX_HTML = STATIC_DIR / "index.html"

app = FastAPI(
    title="GhumDhim Recommendation Service",
    description="Scores destinations, hotels, guides, and activities with trained logistic models.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if STATIC_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class ScoreRequest(BaseModel):
    entity: Entity
    prefs: Dict[str, Any] = Field(default_factory=dict)
    items: List[Dict[str, Any]] = Field(default_factory=list)


class PredictRequest(BaseModel):
    entity: Entity
    features: List[Dict[str, Any]] = Field(default_factory=list)


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def root():
    if INDEX_HTML.exists():
        return FileResponse(INDEX_HTML)
    return HTMLResponse(
        "<h1>GhumDhim Recommendation Service</h1><p>Missing static/index.html</p>",
        status_code=500,
    )


@app.get("/api")
def api_info():
    return {
        "service": "ghumdhim-recommendation",
        "ui": "/",
        "docs": "/docs",
        "health": "/health",
        "score": "POST /v1/score",
    }


@app.get("/health")
def health():
    models = model_status()
    loaded = sum(1 for m in models.values() if m.get("loaded"))
    return {
        "ok": True,
        "service": "ghumdhim-recommendation",
        "modelsLoaded": loaded,
        "models": models,
    }


@app.post("/v1/score")
def score(req: ScoreRequest):
    if not req.items:
        raise HTTPException(status_code=400, detail="items array is required")
    return score_items(req.entity, req.items, req.prefs)


@app.post("/v1/score/{entity}")
def score_entity(entity: Entity, body: Dict[str, Any]):
    prefs = body.get("prefs") or {}
    items = body.get("items") or []
    if not items:
        raise HTTPException(status_code=400, detail="items array is required")
    return score_items(entity, items, prefs)


@app.post("/v1/predict")
def predict(req: PredictRequest):
    if not req.features:
        raise HTTPException(status_code=400, detail="features array is required")
    return predict_from_features(req.entity, req.features)
