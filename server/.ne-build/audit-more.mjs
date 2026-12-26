import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const done = JSON.parse(fs.readFileSync(path.join(__dirname, 'progress.json'), 'utf8'))

const rows = []
for (const [key, value] of Object.entries(done)) {
  if (typeof value !== 'string') continue
  const reasons = []
  if (/[\u0400-\u04FF]/.test(value)) reasons.push('cyrillic')
  if (/[¥$€£]/.test(value)) reasons.push('currency-symbol')
  if (/<[^>]+>/.test(value)) reasons.push('html')
  if (/\b(idig|Inहरू|फिrt|यess|हरेs|लिsting|खalti|नगरма|सजिलй)\b/.test(value) || /idig|Inहरू|फिrt|यess|हरेs|लिsting|खalti|नगरма|सजिलй/.test(value)) {
    reasons.push('garbled')
  }
  if (key.length <= 3 && !/^(AM|PM|OK|ID|AI|or|to|of|in|on|at|by)$/i.test(key) && !['Do', 'We', 'Hi', 'Use', 'You', 'Off', 'Add', 'All', 'Any', 'Ask', 'Bio', 'Day', 'Due', 'End', 'Fee', 'For', 'Get', 'Go', 'Map', 'New', 'No', 'Now', 'Off', 'Pay', 'Per', 'SMS', 'Sun', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].includes(key)) {
    reasons.push('tiny-key')
  }
  if (reasons.length) rows.push(`${reasons.join(',')} \t${JSON.stringify(key)} \t=>\t${value}`)
}
console.log(rows.join('\n'))
console.log('count', rows.length)
