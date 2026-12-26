import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const progressPath = path.join(__dirname, 'progress.json')
const outPath = path.resolve(__dirname, '../../client/src/context/translations.pages.js')
const done = JSON.parse(fs.readFileSync(progressPath, 'utf8'))

const corrections = {
  AbortError: 'कार्य रद्द त्रुटि',
  'Amount refunded': 'फिर्ता गरिएको रकम',
  Announcement: 'घोषणा',
  'Back to Guides': 'गाइडहरूमा फर्कनुहोस्',
  'Booking subtotal': 'बुकिङको उप-कुल',
  Breakdown: 'विवरण',
  'Check Inbox': 'इनबक्स जाँच गर्नुहोस्',
  'Check your inbox': 'तपाईंको इनबक्स जाँच गर्नुहोस्',
  'Check your inbox.': 'तपाईंको इनबक्स जाँच गर्नुहोस्।',
  Confirm: 'पुष्टि गर्नुहोस्',
  Dark: 'गाढा रङ',
  'Data retention': 'डाटा राख्ने अवधि',
  Decline: 'अस्वीकार गर्नुहोस्',
  Declined: 'अस्वीकार गरियो',
  Duration: 'समयावधि',
  Elevation: 'उन्नति',
  EN: 'EN',
  'End date': 'समाप्ति मिति',
  English: 'English',
  Enter: 'प्रविष्ट गर्नुहोस्',
  Escape: 'Escape',
  Experiences: 'अनुभवहरू',
  Field: 'क्षेत्र',
  Filters: 'फिल्टरहरू',
  Flags: 'झण्डाहरू',
  'Forgot Password': 'पासवर्ड बिर्सनुभयो',
  'Forgot your': 'बिर्सनुभयो',
  'Full name': 'पूरा नाम',
  'Full Name': 'पूरा नाम',
  GhumDhim: 'GhumDhim',
  'GhumDhim Account': 'GhumDhim खाता',
  Guests: 'पाहुनाहरू',
  'Guide PAN': 'गाइड प्यान',
  Headline: 'शीर्षक',
  Homestay: 'होमस्टे',
  Hops: 'यात्रा खण्डहरू',
  Inbox: 'इनबक्स',
  Instagram: 'Instagram',
  Jun: 'जुन',
  Languages: 'भाषाहरू',
  'Last 6 months': 'पछिल्ला ६ महिना',
  'Last update': 'अन्तिम अद्यावधिक',
  'Line chart': 'रेखा चार्ट',
  Listing: 'सूची',
  Live: 'प्रत्यक्ष',
  'Loading...': 'लोड हुँदैछ...',
  'Log in': 'लगइन गर्नुहोस्',
  'Log In': 'लगइन गर्नुहोस्',
  Mangsir: 'मंसिर',
  May: 'मे',
  'My trips': 'मेरा यात्राहरू',
  'My Trips': 'मेरा यात्राहरू',
  'Nepal with': 'नेपालसँग',
  Newest: 'सबैभन्दा नयाँ',
  Next: 'अर्को',
  'Offer fee paid': 'अफर शुल्क तिरियो',
  Outdoor: 'बाहिरी',
  'Partly cloudy': 'आंशिक बदली',
  'Party size': 'समूह आकार',
  Pool: 'स्विमिङ पूल',
  'Popular For': 'यसका लागि लोकप्रिय',
  'Regenerate failed': 'पुनः सिर्जना असफल भयो',
  Review: 'समीक्षा',
  Rooms: 'कोठाहरू',
  'Rooms Listed': 'सूचीकृत कोठाहरू',
  Similar: 'मिल्दाजुल्दा',
  'Similar guides': 'मिल्दाजुल्दा गाइडहरू',
  'Submit ticket': 'टिकट पेश गर्नुहोस्',
  Su: 'आइत',
  Th: 'बिही',
  Thu: 'बिही',
  Wrap: 'बेर्नुहोस्',
  'Confirm new password': 'नयाँ पासवर्ड पुष्टि गर्नुहोस्',
  'Create an account and start exploring Nepal with ease.':
    'खाता सिर्जना गर्नुहोस् र सजिलै नेपाल घुम्न थाल्नुहोस्।',
  'Explore the wonders of': 'आश्चर्यहरू अन्वेषण गर्नुहोस्',
  'Namaste! Ask me anything about Nepal travel, bookings, cancellation policies, refunds, or platform help.':
    'नमस्ते! नेपाल यात्रा, बुकिङ, रद्दीकरण नीति, फिर्ता भुक्तानी वा प्लेटफर्म सहयोगबारे मलाई जे पनि सोध्नुहोस्।',
  'Namaste! Welcome to GhumDhim Support. Ask anything about booking policies, cancellations, refunds, payments, or travel planning.':
    'नमस्ते! GhumDhim सहयोगमा स्वागत छ। बुकिङ नीति, रद्दीकरण, फिर्ता, भुक्तानी वा यात्रा योजनाबारे जे पनि सोध्नुहोस्।',
  'Namaste! Welcome to GhumDhim Support. Ask anything about bookings, cancellation policies, refund timelines, payments, or platform navigation.':
    'नमस्ते! GhumDhim सहयोगमा स्वागत छ। बुकिङ, रद्दीकरण नीति, फिर्ता समयसीमा, भुक्तानी वा प्लेटफर्म प्रयोगबारे जे पनि सोध्नुहोस्।',
  'No reports in this queue.': 'यो लाइनमा कुनै प्रतिवेदन छैन।',
  'No worries — enter your email and we’ll send a reset link.':
    'चिन्ता नगर्नुहोस् — आफ्नो इमेल हाल्नुहोस् र हामी रिसेट लिङ्क पठाउनेछौं।',
  "No worries — enter your email and we'll send a reset link.":
    'चिन्ता नगर्नुहोस् — आफ्नो इमेल हाल्नुहोस् र हामी रिसेट लिङ्क पठाउनेछौं।',
  'Saves the public listing and cancellation policy together.':
    'सार्वजनिक सूची र रद्दीकरण नीति सँगै सेभ गर्छ।',
  'Smart Nepal Travel Planner for every kind of traveller.':
    'हरेक प्रकारका यात्रुका लागि स्मार्ट नेपाल यात्रा योजनाकार।',
  'The Khalti payment session expired. Start a new payment.':
    'Khalti भुक्तानी सत्र सकियो। नयाँ भुक्तानी सुरु गर्नुहोस्।',
  'Weather unavailable for this place': 'यो ठाउँको मौसम उपलब्ध छैन',
  'Update email': 'इमेल अपडेट गर्नुहोस्',
  'Update your email, password, and newsletter subscription.':
    'आफ्नो इमेल, पासवर्ड र न्यूजलेटर सदस्यता अपडेट गर्नुहोस्।',
  'Search name, email, business…': 'नाम, इमेल, व्यवसाय खोज्नुहोस्…',
  'Search name, email, subject…': 'नाम, इमेल, विषय खोज्नुहोस्…',
  'Message sent! Check your email for confirmation.':
    'सन्देश पठाइयो! पुष्टिका लागि आफ्नो इमेल जाँच गर्नुहोस्।',
  'A short note for the host': 'आयोजकका लागि छोटो नोट',
  'View All FAQs →': 'सबै प्रश्नोत्तर हेर्नुहोस् →',
  'Warm layers': 'न्यानो कपडा',
  'Days, party size, budget, and a name for this draft.':
    'दिन, समूह आकार, बजेट र यो ड्राफ्टको नाम।',
  'Remove review': 'समीक्षा हटाउनुहोस्',
  'Submit review': 'समीक्षा पेश गर्नुहोस्',
  'Write a review': 'समीक्षा लेख्नुहोस्',
  'Report updated': 'रिपोर्ट अद्यावधिक भयो',
  'Verify your': 'प्रमाणित गर्नुहोस्',
  'Set a new': 'नयाँ सेट गर्नुहोस्',
  'password?': 'पासवर्ड?',
  password: 'पासवर्ड',
  email: 'इमेल',
  Nepal: 'नेपाल',
  and: 'र',
  'See our': 'हेर्नुहोस् हाम्रो',
  'for details.': 'विवरणका लागि।',
  'GhumDhim uses cookies to keep you signed in, remember preferences, improve travel planning, and store your choice to always allow location. See our':
    'GhumDhim ले तपाईंलाई साइन इन राख्न, प्राथमिकता सम्झन, यात्रा योजना सुधार्न र स्थान सधैं अनुमति दिने छनोट राख्न कुकी प्रयोग गर्छ। हेर्नुहोस् हाम्रो',
  ', we sent password reset instructions. The link expires in 1 hour.':
    ', हामीले पासवर्ड रिसेट निर्देशन पठाएका छौं। लिङ्क १ घण्टामा सकिन्छ।',
  'If an account exists for': 'यदि यो खाता छ भने',
  '/ day': '/ दिन',
  '/ person': '/ व्यक्ति',
  '/person': '/व्यक्ति',
  '+ Add First Experience': '+ पहिलो अनुभव थप्नुहोस्',
  '+ Add First Room': '+ पहिलो कोठा थप्नुहोस्',
  "Need a trip that doesn't exist yet?": 'अहिलेसम्म नभएको यात्रा चाहियो?',
  "No hotel — I'll arrange stay": 'होटल चाहिँदैन — म आफैं बसाइ मिलाउँछु',
  occupancy: 'अकुपेन्सी',
  optional: 'ऐच्छिक',
  unsaved: 'सेभ नगरिएको',
  "You're subscribed": 'तपाईं सदस्यतामा हुनुहुन्छ',
  "You haven't listed any rooms yet. Add your rooms to start receiving guest bookings.":
    'तपाईंले अहिलेसम्म कुनै कोठा सूचीबद्ध गर्नुभएको छैन। पाहुना बुकिङ पाउन कोठा थप्नुहोस्।',
  "Reach us anytime — we're happy to help with bookings, itineraries and travel questions.":
    'जुनसुकै बेला सम्पर्क गर्नुहोस् — बुकिङ, यात्रा तालिका र यात्रा प्रश्नमा हामी मद्दत गर्न तयार छौं।',
  "Tell us your dates, pace, and must-sees — we'll shape a custom Nepal itinerary around you.":
    'आफ्ना मिति, गति र हेर्नैपर्ने ठाउँ बताउनुहोस् — हामी तपाईंअनुसार नेपाल यात्रा तालिका बनाउँछौं।',
  'Khalti did not return a payment link': 'Khalti ले भुक्तानी लिङ्क दिएन',
  'Become Nepal’s go-to companion for exploring and experiencing.':
    'नेपाल घुम्न र अनुभव गर्न भरपर्दो साथी बन्ने।',
  "Become Nepal's go-to companion for exploring and experiencing.":
    'नेपाल घुम्न र अनुभव गर्न भरपर्दो साथी बन्ने।',
  'Connect with verified local guides who know Nepal’s trails, culture, and hidden stories — so every journey feels personal.':
    'नेपालका पदमार्ग, संस्कृति र लुकेका कथा जान्ने प्रमाणित स्थानीय गाइडसँग जोडिनुहोस् — ताकि हरेक यात्रा व्यक्तिगत लागोस्।',
  "Connect with verified local guides who know Nepal's trails, culture, and hidden stories — so every journey feels personal.":
    'नेपालका पदमार्ग, संस्कृति र लुकेका कथा जान्ने प्रमाणित स्थानीय गाइडसँग जोडिनुहोस् — ताकि हरेक यात्रा व्यक्तिगत लागोस्।',
  pending: 'प्रतीक्षारत',
  confirmed: 'पुष्टि भयो',
  completed: 'सम्पन्न भयो',
  cancelled: 'रद्द गरियो',
  rejected: 'अस्वीकृत',
  accepted: 'स्वीकृत',
  requested: 'अनुरोध गरिएको',
  paid: 'भुक्तानी गरिएको',
  failed: 'असफल',
  unpaid: 'भुक्तानी नगरिएको',
  hotel: 'होटल',
  guide: 'गाइड',
  activity: 'गतिविधि',
  package: 'प्याकेज',
  'checked in': 'चेक इन भयो',
  checked_in: 'चेक इन भयो',
  'in progress': 'प्रगतिमा',
  in_progress: 'प्रगतिमा',
  'checked out': 'चेक आउट भयो',
  approved: 'स्वीकृत',
  resolved: 'समाधान भयो',
  closed: 'बन्द',
  open: 'खुला',
  draft: 'मस्यौदा',
  active: 'सक्रिय',
  upcoming: 'आगामी',
  refunded: 'फिर्ता गरिएको',
  initiated: 'सुरु गरिएको',
  WhatsApp: 'WhatsApp',
  URL: 'URL',
}

for (const [key, value] of Object.entries(corrections)) {
  done[key] = value
}

for (const [key, value] of Object.entries(done)) {
  if (typeof value !== 'string') continue
  done[key] = value
    .replaceAll('घुमफिर', 'घुमधिम')
    .replaceAll('घुमढिम', 'घुमधिम')
    .replaceAll('समिक्षा', 'समीक्षा')
    .replaceAll('गेष्ट', 'गेस्ट')
    .replaceAll('इबक्स', 'इनबक्स')
    .replaceAll('अध्यावधिक', 'अद्यावधिक')
    .replaceAll('फिrt', 'फिर्ता')
}

delete done.Don
for (const key of Object.keys(done)) {
  if (/^M\d/.test(key) || key === 'GD-1001' || /@/.test(key)) delete done[key]
}

function normalizeKey(key) {
  return String(key)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

const normalized = {}
for (const [key, value] of Object.entries(done)) {
  if (typeof value !== 'string' || !value.trim()) continue
  normalized[normalizeKey(key)] = value.trim()
}

fs.writeFileSync(progressPath, JSON.stringify(normalized, null, 2))
const entries = Object.keys(normalized)
  .sort((a, b) => a.localeCompare(b))
  .map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(normalized[key])},`)
  .join('\n')
fs.writeFileSync(
  outPath,
  `/** English to Nepali UI dictionary for GhumDhim pages. */\nexport const PAGE_TRANSLATIONS = {\n${entries}\n}\n`
)
console.log('wrote', Object.keys(normalized).length, 'entries')
