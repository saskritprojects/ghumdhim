import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '../../client/src')
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))
const curated = fs.readFileSync(path.resolve(__dirname, '../../client/src/context/translations.js'), 'utf8')

const dict = new Set(Object.keys(done))
for (const m of curated.matchAll(/['"]([^'"]+)['"]\s*:/g)) dict.add(m[1])

const files = []
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    const st = fs.statSync(p)
    if (st.isDirectory()) walk(p)
    else if (/\.(jsx|js)$/.test(name) && !name.startsWith('translations')) files.push(p)
  }
}
walk(root)

function has(s) {
  const t = s.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim()
  return dict.has(t) || dict.has(t.toLowerCase())
}

const missing = new Map()
function add(raw, file) {
  const s = String(raw || '')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s || s.length < 2 || s.length > 180) return
  if (!/[A-Za-z]{2,}/.test(s)) return
  if (/^(gd-|is-|http|\/api\/|#)/.test(s)) return
  if (/[;=<>{}]|&&|\|\||=>/.test(s)) return
  if (has(s)) return
  if (!missing.has(s)) missing.set(s, file)
}

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
  const rel = path.relative(root, file)
  for (const m of text.matchAll(/>([^<>{}]{2,180})</g)) add(m[1], rel)
  for (const m of text.matchAll(
    /(?:placeholder|title|aria-label|label|alt|confirmLabel|cancelLabel|empty|subtitle|message|switchLabel)=\{?['"]([^'"]{2,180})['"]/g
  )) {
    add(m[1], rel)
  }
  for (const m of text.matchAll(
    /(?:toast\.(?:error|success|info)|setError)\(\s*['"]([^'"]{2,180})['"]/g
  )) {
    add(m[1], rel)
  }
}

const list = [...missing.entries()].sort((a, b) => a[0].localeCompare(b[0]))
fs.writeFileSync(
  path.join(__dirname, 'missing-ui.txt'),
  list.map(([s, f]) => `${s}\t${f}`).join('\n') + '\n'
)
console.log('missing source strings', list.length)
console.log(list.slice(0, 80).map(([s, f]) => `${s}  [${f}]`).join('\n'))
