import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))
const rows = Object.entries(done)
  .filter(([key]) => key.length <= 18 && /^[A-Za-z][A-Za-z0-9 +/'’.-]*$/.test(key))
  .sort((a, b) => a[0].localeCompare(b[0]))
  .map(([key, value]) => `${key} => ${value}`)
fs.writeFileSync(path.join(__dirname, 'short-keys.txt'), rows.join('\n') + '\n')
console.log('short keys', rows.length)
