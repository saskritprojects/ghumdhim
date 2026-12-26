import '../src/config/env.js'
import { generateGeminiJson } from '../src/services/ai/geminiClient.js'

const batch = ['Save changes', 'Wishlist', 'Not included']
const result = await generateGeminiJson({
  system:
    'Translate each English UI string to natural Nepali Devanagari. Return JSON {"translations":["..."]} with exactly one Nepali string per input, in the same order.',
  user: JSON.stringify({ strings: batch }),
  temperature: 0.1,
  maxOutputTokens: 800,
})
console.log(JSON.stringify(result.data, null, 2))
