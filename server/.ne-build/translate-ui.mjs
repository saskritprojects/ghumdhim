import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import '../src/config/env.js'
import { generateGeminiJson, isGeminiConfigured } from '../src/services/ai/geminiClient.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const keepPath = path.join(__dirname, 'ui-keep.txt')
const progressPath = path.join(__dirname, 'progress.json')
const outPath = path.resolve(__dirname, '../../client/src/context/translations.pages.js')

const strings = fs
  .readFileSync(keepPath, 'utf8')
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean)

let done = {}
if (fs.existsSync(progressPath)) {
  done = JSON.parse(fs.readFileSync(progressPath, 'utf8'))
}

function isGood(value) {
  return (
    typeof value === 'string' &&
    value.trim() &&
    /[\u0900-\u097F]/.test(value) &&
    !/[\uAC00-\uD7AF\u0980-\u09FF]/.test(value) &&
    !/abbreviated month|keyboard label|huss huncha/i.test(value)
  )
}

function writeOutputs() {
  fs.writeFileSync(progressPath, JSON.stringify(done, null, 2))
  const entries = Object.keys(done)
    .filter((key) => isGood(done[key]))
    .sort((a, b) => a.localeCompare(b))
    .map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(done[key])},`)
    .join('\n')
  fs.writeFileSync(
    outPath,
    `/** English to Nepali UI dictionary for GhumDhim pages. */\nexport const PAGE_TRANSLATIONS = {\n${entries}\n}\n`
  )
}

async function translateBatch(batch) {
  const result = await generateGeminiJson({
    system:
      'Translate each English UI string to natural Nepali Devanagari. Keep GhumDhim, Khalti, KYC, Google, and emails unchanged. Use रू for NPR. Return JSON {"translations":["..."]} with exactly one Nepali string per input, in the same order.',
    user: JSON.stringify({ strings: batch }),
    temperature: 0.1,
    maxOutputTokens: 3500,
  })
  const list = Array.isArray(result?.data?.translations)
    ? result.data.translations
    : Array.isArray(result?.data)
      ? result.data
      : []
  batch.forEach((key, index) => {
    const value = list[index]
    if (isGood(value)) done[key] = String(value).trim()
  })
}

async function main() {
  if (!isGeminiConfigured()) throw new Error('Gemini is not configured')
  const pending = strings.filter((s) => !isGood(done[s]))
  console.log(`pending ${pending.length} of ${strings.length}`)
  const size = 20
  for (let i = 0; i < pending.length; i += size) {
    const batch = pending.slice(i, i + size)
    let ok = false
    for (let attempt = 1; attempt <= 4 && !ok; attempt += 1) {
      try {
        await translateBatch(batch)
        ok = batch.every((s) => isGood(done[s]))
        if (!ok) throw new Error('incomplete batch')
      } catch (error) {
        console.log(`batch ${Math.floor(i / size) + 1} attempt ${attempt}: ${error.message}`)
        const waitMs = /quota|rate-limit|retry in/i.test(error.message) ? 60000 : 1000 * attempt
        await new Promise((r) => setTimeout(r, waitMs))
      }
    }
    if (!ok) {
      for (const item of batch) {
        if (isGood(done[item])) continue
        try {
          await translateBatch([item])
        } catch (error) {
          console.log(`skip: ${error.message}`)
        }
      }
    }
    writeOutputs()
    console.log(`saved ${strings.filter((s) => isGood(done[s])).length}/${strings.length}`)
    await new Promise((r) => setTimeout(r, 4500))
  }
  writeOutputs()
  const missing = strings.filter((s) => !isGood(done[s]))
  console.log(`missing ${missing.length}`)
  if (missing.length) console.log(missing.slice(0, 20).join('\n'))
  console.log('done')
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
