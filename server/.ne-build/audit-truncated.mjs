import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))
const rows = []
for (const [key, value] of Object.entries(done)) {
  if (typeof value !== 'string') continue
  if (key.length >= 24 && value.replace(/[^\u0900-\u097F]/g, '').length < Math.min(8, key.length / 6)) {
    rows.push(`SHORTVAL ${key} => ${value}`)
  }
  if (/घुमफिर|घुमढिम|समिक्षा|अध्यावधिक|पुरा |गेष्ट|इबक्स|%s/.test(value)) {
    rows.push(`SPELL ${key} => ${value}`)
  }
}
console.log(rows.join('\n'))
console.log('count', rows.length)
