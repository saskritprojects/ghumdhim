import { PAGE_TRANSLATIONS } from '../../client/src/context/translations.pages.js'
import { TRANSLATIONS } from '../../client/src/context/translations.js'

const keys = [
  'Home',
  'Save changes',
  "What you'll do",
  'Not included',
  'KYC Verify',
  'Account status',
  'pending',
  'Decline',
]
console.log('pages', Object.keys(PAGE_TRANSLATIONS).length)
console.log('all', Object.keys(TRANSLATIONS).length)
for (const key of keys) console.log(`${key} => ${TRANSLATIONS[key] || 'MISSING'}`)
