import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const keep = fs
  .readFileSync(path.join(__dirname, 'ui-keep.txt'), 'utf8')
  .trim()
  .split(/\r?\n/)
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))

function isGood(value) {
  return (
    typeof value === 'string' &&
    value.trim() &&
    /[\u0900-\u097F]/.test(value) &&
    !/[\uAC00-\uD7AF\u0980-\u09FF]/.test(value) &&
    !/abbreviated month|keyboard label|huss huncha/i.test(value)
  )
}

const pending = keep.filter((key) => !isGood(done[key]))
fs.writeFileSync(path.join(__dirname, 'pending-all.txt'), pending.join('\n') + '\n')
console.log('pending', pending.length)
