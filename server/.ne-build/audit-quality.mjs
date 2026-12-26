import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const keep = fs
  .readFileSync(path.join(__dirname, 'ui-keep.txt'), 'utf8')
  .trim()
  .split(/\r?\n/)
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))

const brand = /^(GhumDhim|KYC|Google|Khalti|NPR|URL|PAN|AI|OSM|PDF|CSV|OK|AM|PM|EN|Rs|FAQ|FAQs|WiFi|WhatsApp|Facebook|Instagram|Bikram|Sambat)$/i

function isJunk(key) {
  return (
    key === 'GD-1001' ||
    /^M\d/.test(key) ||
    /@/.test(key) ||
    key === 'URL' ||
    key === 'WhatsApp'
  )
}

const missing = keep.filter((key) => !isJunk(key) && !(typeof done[key] === 'string' && /[\u0900-\u097F]/.test(done[key])))
const latinRows = []
const shortRows = []
const suspicious = []

for (const key of keep) {
  if (isJunk(key)) continue
  const value = done[key]
  if (typeof value !== 'string') continue
  const latin = [...value.matchAll(/[A-Za-z][A-Za-z0-9+./_-]{1,}/g)]
    .map((m) => m[0])
    .filter((w) => !brand.test(w))
  if (latin.length) latinRows.push(`${latin.join('|')} \t${key} \t=>\t${value}`)
  if (value.replace(/[^\u0900-\u097F]/g, '').length < 2 && key.length > 8) {
    shortRows.push(`${key} \t=>\t${value}`)
  }
  if (/email|host|Host|FAQ|admin|Admin|login|Login|password/i.test(value)) {
    suspicious.push(`${key} \t=>\t${value}`)
  }
}

const important = [
  "What you'll do",
  'What you will do (one per line)',
  'Included',
  'Not included',
  'Wishlist',
  'Save changes',
  'KYC Verify',
  'Account status',
  'Reason',
  'Saturday',
  'Hi',
  'January',
  'Upload two document photos: citizenship, and the business document for your provider type. Admin reviews these before verification.',
]

const importantMissing = important.filter((key) => !(typeof done[key] === 'string' && /[\u0900-\u097F]/.test(done[key])))

fs.writeFileSync(path.join(__dirname, 'latin-audit.txt'), latinRows.join('\n') + '\n')
fs.writeFileSync(path.join(__dirname, 'suspicious-audit.txt'), suspicious.join('\n') + '\n')

console.log('ui keys', keep.filter((k) => !isJunk(k)).length)
console.log('missing ui', missing.length)
if (missing.length) console.log(missing.join('\n'))
console.log('important missing', importantMissing)
console.log('latin leftovers', latinRows.length)
console.log(latinRows.slice(0, 60).join('\n'))
console.log('short', shortRows.length)
console.log(shortRows.slice(0, 20).join('\n'))
console.log('suspicious', suspicious.length)
console.log(suspicious.slice(0, 40).join('\n'))
