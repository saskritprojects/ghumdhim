import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGeminiHistory } from './geminiClient.js';

describe('normalizeGeminiHistory', () => {
  it('drops a leading assistant welcome and a trailing user turn', () => {
    const turns = normalizeGeminiHistory([
      { role: 'assistant', text: 'Namaste! Welcome.' },
      { role: 'user', text: 'Best time to visit?' },
      { role: 'assistant', text: 'Autumn is usually clearest.' },
      { role: 'user', text: 'And Chitwan?' },
    ]);

    assert.deepEqual(turns, [
      { role: 'user', parts: [{ text: 'Best time to visit?' }] },
      { role: 'model', parts: [{ text: 'Autumn is usually clearest.' }] },
    ]);
  });

  it('returns an empty list for invalid history', () => {
    assert.deepEqual(normalizeGeminiHistory(null), []);
    assert.deepEqual(normalizeGeminiHistory([{ role: 'system', text: 'x' }]), []);
  });
});
