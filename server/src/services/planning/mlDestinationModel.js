import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { computeDestinationFeatures } from './destinationFeatures.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODEL_PATH = path.resolve(
  __dirname,
  '../../../../ml/models/destination_classifier.json'
);

let cachedModel = null;
let loadAttempted = false;

function loadModel() {
  if (loadAttempted) return cachedModel;
  loadAttempted = true;
  try {
    if (!fs.existsSync(MODEL_PATH)) return null;
    const raw = fs.readFileSync(MODEL_PATH, 'utf8');
    cachedModel = JSON.parse(raw);
    if (
      !cachedModel?.coefficients?.length ||
      cachedModel.coefficients.length !== (cachedModel.feature_names?.length || 0)
    ) {
      cachedModel = null;
      return null;
    }
    return cachedModel;
  } catch {
    cachedModel = null;
    return null;
  }
}

function sigmoid(z) {
  if (z >= 0) {
    const expNeg = Math.exp(-z);
    return 1 / (1 + expNeg);
  }
  const expPos = Math.exp(z);
  return expPos / (1 + expPos);
}

function imputeAndScale(rawFeatures, model) {
  const names = model.feature_names || [];
  const imputerMeans = model.imputer_means || [];
  const scalerMeans = model.scaler_means || [];
  const scalerScales = model.scaler_scales || [];

  return names.map((name, i) => {
    let value = rawFeatures[name];
    if (value == null || Number.isNaN(value)) {
      value = imputerMeans[i] ?? 0;
    }
    const scale = scalerScales[i] || 1;
    const mean = scalerMeans[i] ?? 0;
    return (Number(value) - mean) / scale;
  });
}

/**
 * Predict P(user likes destination) using exported logistic regression weights.
 * Returns null when model file is missing.
 */
export function predictLikeProbability(dest, prefs = {}) {
  const model = loadModel();
  if (!model?.coefficients?.length) return null;

  const raw = computeDestinationFeatures(dest, prefs);
  const scaled = imputeAndScale(raw, model);
  let z = Number(model.intercept) || 0;
  for (let i = 0; i < model.coefficients.length; i += 1) {
    z += model.coefficients[i] * (scaled[i] ?? 0);
  }
  return sigmoid(z);
}

export function isMlModelLoaded() {
  return Boolean(loadModel()?.coefficients?.length);
}

export function getModelMeta() {
  const model = loadModel();
  if (!model) return null;
  return {
    modelType: model.model_type,
    target: model.target,
    featureWeights: model.normalized_feature_weights || {},
    metrics: model.metrics || {},
  };
}
