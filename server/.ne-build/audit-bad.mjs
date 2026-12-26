import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))

const bad = []
for (const [key, value] of Object.entries(done)) {
  if (typeof value !== 'string') {
    bad.push([key, value, 'not-string'])
    continue
  }
  const reasons = []
  if (!/[\u0900-\u097F]/.test(value)) reasons.push('no-devanagari')
  if (/[\uAC00-\uD7AF\u0980-\u09FF]/.test(value)) reasons.push('wrong-script')
  if (/\uFFFD/.test(value) || /Ã.|Â.|à¤/.test(value)) reasons.push('mojibake')
  if (/abbreviated month|keyboard label|huss huncha/i.test(value)) reasons.push('placeholder-label')
  if (/^[A-Za-z0-9 .,'!?/&+-]{3,}$/.test(value) && /[A-Za-z]{4,}/.test(value) && !/[\u0900-\u097F]/.test(value)) {
    reasons.push('still-english')
  }
  if (key === value) reasons.push('identity')
  if (reasons.length) bad.push([key, value, reasons.join(',')])
}

fs.writeFileSync(
  path.join(__dirname, 'bad-audit.txt'),
  bad.map((row) => `${row[2]}\t${row[0]}\t=>\t${row[1]}`).join('\n') + '\n'
)
console.log('bad', bad.length)
console.log(bad.slice(0, 40).map((row) => `${row[2]} | ${row[0]} => ${row[1]}`).join('\n'))
