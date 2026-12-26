import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))

const rows = []
for (const [key, value] of Object.entries(done)) {
  if (typeof value !== 'string') continue
  const reasons = []
  if (/<[^>]+>/.test(value)) reasons.push('html')
  if (/[\u0900-\u097F][A-Za-z]|[A-Za-z][\u0900-\u097F]/.test(value.replace(/GhumDhim|KYC|Google|Khalti|NPR|URL|PAN|AI|FAQ|WiFi|WhatsApp|Open-Meteo|GD-\d+|JPG|PNG|GIF|WebP|NPT|GST|API|Brave|Shields|Esc|Zoom|Bikram|Sambat/g, ''))) {
    reasons.push('mixed-script-word')
  }
  if (/[\u0900-\u097F].*[A-Za-z]{2,}.*[\u0900-\u097F]/.test(value) && /[A-Za-z]{2,}/.test(value.replace(/GhumDhim|KYC|Google|Khalti|NPR|URL|PAN|AI|FAQ|FAQs|WiFi|WhatsApp|Open-Meteo|GD-|JPG|PNG|GIF|WebP|NPT|GST|API|Brave|Shields|host|email|admin|itinerary|preview|comma|blocker|audit|Zoom|Nepali/gi, ''))) {
    reasons.push('latin-inside')
  }
  if (value.length > key.length * 3 + 40) reasons.push('too-long')
  if (/[^\u0000-\u007F\u0900-\u097F\s.,!?;:'"“”‘’()[\]/+\-–—…₹%&@#*]/.test(value) && /[а-яА-Я]|[ก-๙]/.test(value)) {
    reasons.push('other-script')
  }
  if (reasons.length) rows.push(`${reasons.join(',')} \t${key} \t=>\t${value}`)
}

fs.writeFileSync(path.join(__dirname, 'corrupt-audit.txt'), rows.join('\n') + '\n')
console.log('corrupt', rows.length)
console.log(rows.join('\n'))
