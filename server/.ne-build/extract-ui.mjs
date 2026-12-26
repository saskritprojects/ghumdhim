import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '../../client/src')
const files = []

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name)
    const st = fs.statSync(p)
    if (st.isDirectory()) walk(p)
    else if (/\.(jsx|js)$/.test(name) && name !== 'translations.pages.js') files.push(p)
  }
}

walk(root)

const found = new Set()

function add(raw) {
  const s = String(raw || '')
    .replace(/\\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s || s.length < 2 || s.length > 180) return
  if (!/[A-Za-z]/.test(s)) return
  if (/^(gd-|is-|http|\/api\/|#)/.test(s)) return
  if (/[;=<>{}]|&&|\|\||=>|===|!==/.test(s)) return
  if (/\b(return|const|let|function|import|export|className|undefined)\b/.test(s)) return
  if (/^[)(:.,/+\-]/.test(s)) return
  if (/^[a-z0-9_./:-]+$/.test(s) && !/\s/.test(s)) return
  found.add(s)
}

for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
  for (const m of text.matchAll(/>([^<>{}]{2,180})</g)) add(m[1])
  for (const m of text.matchAll(
    /(?:placeholder|title|aria-label|label|alt|confirmLabel|cancelLabel|empty|subtitle|message|switchLabel)=\{?['"]([^'"]{2,180})['"]/g
  )) {
    add(m[1])
  }
  for (const m of text.matchAll(
    /(?:toast\.(?:error|success|info)|setError)\(\s*['"]([^'"]{2,180})['"]/g
  )) {
    add(m[1])
  }
  for (const m of text.matchAll(/['"]([A-Z][^'"]{1,160})['"]/g)) {
    const s = m[1]
    if (/\s/.test(s) || /[a-z]/.test(s)) add(s)
  }
}

const extra = [
  "What you'll do",
  'What you will do (one per line)',
  'Included',
  'Included (one per line)',
  'Not included',
  'Not included (one per line)',
  'Account status',
  'Reason',
  'After verifying KYC you can:',
  'KYC Verify',
  'Save changes',
]

for (const s of extra) found.add(s)

const list = [...found].sort((a, b) => a.localeCompare(b))
fs.writeFileSync(path.join(__dirname, 'ui-keep.txt'), list.join('\n'))
console.log(`files ${files.length} strings ${list.length}`)
