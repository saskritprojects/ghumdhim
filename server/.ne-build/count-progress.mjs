import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const keep = fs
  .readFileSync(path.join(__dirname, 'ui-keep.txt'), 'utf8')
  .trim()
  .split(/\r?\n/)
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))
const good = keep.filter((key) => {
  const value = done[key]
  return typeof value === 'string' && /[\u0900-\u097F]/.test(value)
})
console.log(`${good.length}/${keep.length}`)
if (good.length < keep.length) process.exit(2)
