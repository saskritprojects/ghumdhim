# ML Prototype (Python / scikit-learn / weighted scoring)

This folder supports smart destination / hotel / guide / activity recommendations.

## Recommendation microservice

FastAPI app in [`ml/service/`](service/README.md):

```bash
pip install -r ml/requirements.txt
npm run ml:serve
```

- Health: http://127.0.0.1:8001/health  
- Score API: `POST /v1/score` with `{ entity, prefs, items }`  
- Wire Node via `ML_SERVICE_URL=http://127.0.0.1:8001`

## Install

```bash
pip install -r requirements.txt
```

## Labels (no hardcoded / synthetic reviews)

ML trains **only** from real Mongo interactions:

- Wishlists users actually save
- Reviews users actually submit

Nothing invents fake reviews for training.

```bash
npm run ml:status --prefix server
```

If labels are empty, recommend APIs still work with explainable rule scoring. After real users leave data:

```bash
npm run ml:pipeline
```

To remove old synthetic labels (one-time cleanup):

```bash
npm run ml:cleanup-synthetic
```

## Build destination dataset

```bash
python ml/scripts/build_destination_dataset.py --output ml/datasets/destination_dataset.csv
```

Mongo URI resolution (first match wins):

1. `--mongo-uri`
2. `MONGO_URI` env
3. `server/.env` `MONGO_URI`

## Train destination classifier (`y_like`)

```bash
python ml/scripts/train_destination_model.py
```

## Hotel / guide / activity models

```bash
python ml/scripts/build_entity_datasets.py
python ml/scripts/train_entity_model.py
```

## Kaggle Nepal datasets (optional)

```env
KAGGLE_API_TOKEN=KGAT_xxxxxxxx
KAGGLE_USERNAME=your_username
```

```bash
npm run ml:kaggle
```
