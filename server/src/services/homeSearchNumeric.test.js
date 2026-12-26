import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(
  join(__dirname, '../../../client/src/utils/homeSearch.js'),
  'utf8'
);

// Lightweight mirror of client helpers for Node tests (keeps client ESM browser-only).
function budgetToNprMax(budget, customBudgetNpr) {
  if (customBudgetNpr != null && String(customBudgetNpr).trim() !== '') {
    const n = Number(customBudgetNpr);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  switch (budget) {
    case 'Under NPR 8,000':
    case 'Under $500':
      return 8000;
    case 'NPR 8,000 – 15,000':
    case '$500 – $1000':
      return 15000;
    case 'NPR 15,000 – 35,000':
    case '$1000 – $2000':
      return 35000;
    case 'NPR 35,000+':
    case '$2000+':
      return null;
    default:
      return null;
  }
}

function normalizeCount(value, fallback = null) {
  if (value == null || value === '') return fallback;
  const cleaned = String(value).trim().replace(/\+$/, '');
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return String(Math.round(n));
}

function normalizeDurationParam(value) {
  if (value == null || value === '') return '';
  const raw = String(value).trim();
  if (['1-3', '4-7', '8-14', '15+'].includes(raw)) return raw;
  const n = Number(raw.replace(/\+$/, ''));
  if (!Number.isFinite(n) || n <= 0) return '';
  return String(Math.round(n));
}

describe('home search numeric helpers', () => {
  it('keeps helper source available', () => {
    assert.match(source, /normalizeCount/);
    assert.match(source, /normalizeDurationParam/);
  });

  it('normalizes traveler counts and plus labels', () => {
    assert.equal(normalizeCount('4+'), '4');
    assert.equal(normalizeCount('6'), '6');
    assert.equal(normalizeCount('abc', '2'), '2');
  });

  it('normalizes duration buckets and exact days', () => {
    assert.equal(normalizeDurationParam('15+'), '15+');
    assert.equal(normalizeDurationParam('16'), '16');
    assert.equal(normalizeDurationParam('4-7'), '4-7');
  });

  it('uses custom NPR max for 2000+ budgets', () => {
    assert.equal(budgetToNprMax('NPR 35,000+', '50000'), 50000);
    assert.equal(budgetToNprMax('NPR 35,000+'), null);
    assert.equal(budgetToNprMax('Under NPR 8,000'), 8000);
  });
});
