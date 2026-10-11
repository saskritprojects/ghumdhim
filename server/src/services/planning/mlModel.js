import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODELS_DIR = path.resolve(__dirname, '../../../../ml/models');

const cache = new Map();

function sigmoid(z) {
  if (z >= 0) {
    const expNeg = Math.exp(-z);
    return 1 / (1 + expNeg);
  }
  const expPos = Math.exp(z);
  return expPos / (1 + expPos);
}

function loadModel(name) {
  if (cache.has(name)) return cache.get(name);
  const modelPath = path.join(MODELS_DIR, `${name}.json`);
  try {
    if (!fs.existsSync(modelPath)) {
      cache.set(name, null);
      return null;
    }
    const model = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
    if (
      !model?.coefficients?.length ||
      model.coefficients.length !== (model.feature_names?.length || 0)
    ) {
      cache.set(name, null);
      return null;
    }
    cache.set(name, model);
    return model;
  } catch {
    cache.set(name, null);
    return null;
  }
}

function imputeAndScale(rawFeatures, model) {
  const names = model.feature_names || [];
  const imputerMeans = model.imputer_means || [];
  const scalerMeans = model.scaler_means || [];
  const scalerScales = model.scaler_scales || [];

  return names.map((name, i) => {
    let value = rawFeatures[name];
    if (value == null || Number.isNaN(Number(value))) {
      value = imputerMeans[i] ?? 0;
    }
    const scale = scalerScales[i] || 1;
    const mean = scalerMeans[i] ?? 0;
    return (Number(value) - mean) / scale;
  });
}

export function isModelLoaded(name) {
  return Boolean(loadModel(name)?.coefficients?.length);
}

export function predictProbability(name, rawFeatures) {
  const model = loadModel(name);
  if (!model) return null;
  const scaled = imputeAndScale(rawFeatures, model);
  let z = Number(model.intercept) || 0;
  for (let i = 0; i < model.coefficients.length; i += 1) {
    z += model.coefficients[i] * (scaled[i] ?? 0);
  }
  return sigmoid(z);
}

export function blendMlScore(ruleScore, mlProb, mlWeight = 0.7) {
  if (mlProb == null) return Math.max(0, Math.min(100, Math.round(ruleScore)));
  const mlScore = mlProb * 100;
  return Math.max(
    0,
    Math.min(100, Math.round(mlScore * mlWeight + ruleScore * (1 - mlWeight)))
  );
}
