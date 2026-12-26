import { TRANSLATIONS } from '../../client/src/context/translations.js'
import { PAGE_TRANSLATIONS } from '../../client/src/context/translations.pages.js'

const must = [
  'Decline',
  'English',
  'EN',
  'Instagram',
  'Similar',
  'Experiences',
  'Forgot Password',
  'Filters',
  'Full name',
  'Back to Guides',
  'Loading...',
  'Jun',
  'Next',
  'Homestay',
  'Hops',
  'Wrap',
  "What you'll do",
  'Not included',
  'Save changes',
  'KYC Verify',
  'Wishlist',
  "Discover Nepal's most loved places — from lakeside cities to Himalayan trails.",
  "We're Here to Help!",
  "Need a trip that doesn't exist yet?",
  'pending',
  'checked in',
  'See our',
  'password?',
]

const badNeedles = ['इनलाइन', 'स्तन', 'पिण्ड', '%s', 'घुमफिर', 'हालidig', 'डिजोन', '<g id', 'फिrt', 'यess']
const bad = []
for (const [key, value] of Object.entries(PAGE_TRANSLATIONS)) {
  if (badNeedles.some((n) => String(value).includes(n))) bad.push(`${key} => ${value}`)
}

console.log('pages', Object.keys(PAGE_TRANSLATIONS).length)
for (const key of must) console.log(`${key} => ${TRANSLATIONS[key] || 'MISSING'}`)
console.log('bad leftovers', bad.length)
if (bad.length) console.log(bad.join('\n'))
const missing = must.filter((key) => !TRANSLATIONS[key])
if (missing.length) {
  console.log('missing', missing)
  process.exit(2)
}
