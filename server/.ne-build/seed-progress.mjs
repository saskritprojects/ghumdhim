import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pagesPath = path.resolve(__dirname, '../../client/src/context/translations.pages.js')
const progressPath = path.join(__dirname, 'progress.json')
const mod = await import(pathToFileURL(pagesPath).href)
const current = mod.PAGE_TRANSLATIONS || {}
const done = {}
for (const [key, value] of Object.entries(current)) {
  if (typeof value === 'string' && /[\u0900-\u097F]/.test(value) && !/[\uAC00-\uD7AF\u0980-\u09FF]/.test(value)) {
    done[key] = value
  }
}
fs.writeFileSync(progressPath, JSON.stringify(done, null, 2))
console.log('seeded', Object.keys(done).length)
