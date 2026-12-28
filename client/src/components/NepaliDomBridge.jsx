import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useLanguage } from '../context/LanguageContext'
import { TRANSLATIONS, toNepaliDigits } from '../context/translations'

const originals = new WeakMap()
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt']

const LOOKUP = (() => {
  const map = Object.create(null)
  for (const [key, value] of Object.entries(TRANSLATIONS)) {
    const normalized = normalize(key)
    if (!normalized) continue
    map[normalized] = value
    map[normalized.toLowerCase()] = value
  }
  return map
})()

const DATE_TOKENS = [
  ['January', 'जनवरी'],
  ['February', 'फेब्रुअरी'],
  ['March', 'मार्च'],
  ['April', 'अप्रिल'],
  ['June', 'जुन'],
  ['July', 'जुलाई'],
  ['August', 'अगस्ट'],
  ['September', 'सेप्टेम्बर'],
  ['October', 'अक्टोबर'],
  ['November', 'नोभेम्बर'],
  ['December', 'डिसेम्बर'],
  ['Sunday', 'आइतबार'],
  ['Monday', 'सोमबार'],
  ['Tuesday', 'मंगलबार'],
  ['Wednesday', 'बुधबार'],
  ['Thursday', 'बिहीबार'],
  ['Friday', 'शुक्रबार'],
  ['Saturday', 'शनिबार'],
  ['Sept', 'सेप्टे'],
  ['Jan', 'जन'],
  ['Feb', 'फेब्रु'],
  ['Mar', 'मार्च'],
  ['Apr', 'अप्रि'],
  ['May', 'मे'],
  ['Jun', 'जुन'],
  ['Jul', 'जुल'],
  ['Aug', 'अग'],
  ['Sep', 'सेप्टे'],
  ['Oct', 'अक्टो'],
  ['Nov', 'नोभे'],
  ['Dec', 'डिसे'],
  ['Sun', 'आइत'],
  ['Mon', 'सोम'],
  ['Tue', 'मंगल'],
  ['Wed', 'बुध'],
  ['Thu', 'बिही'],
  ['Fri', 'शुक्र'],
  ['Sat', 'शनि'],
]

function normalize(value) {
  return String(value || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function translateDateTokens(value) {
  if (!/\d/.test(value) && !DATE_TOKENS.some(([en]) => value === en)) return ''
  let next = value
  let changed = false
  for (const [en, ne] of DATE_TOKENS) {
    const re = new RegExp(`\\b${en}\\b`, 'g')
    if (re.test(next)) {
      next = next.replace(new RegExp(`\\b${en}\\b`, 'g'), ne)
      changed = true
    }
  }
  if (!changed) return ''
  return toNepaliDigits(next)
}

function translatePattern(value) {
  const money = value.match(/^(NPR|Rs\.?)\s*([\d,]+(?:\.\d+)?)([kKmM])?$/i)
  if (money) {
    const suffix = money[3]
      ? money[3].toLowerCase() === 'm'
        ? 'M'
        : 'k'
      : ''
    return `रू ${toNepaliDigits(money[2])}${suffix}`
  }

  const welcome = value.match(/^Welcome back,\s+(.+)$/i)
  if (welcome) return `फेरि स्वागत छ, ${welcome[1]}`

  const paid = value.match(/^Paid NPR\s*([\d,]+(?:\.\d+)?)(.*)$/i)
  if (paid) return `भुक्तानी भयो रू ${toNepaliDigits(paid[1])}${paid[2] || ''}`

  const due = value.match(/^Due · NPR\s*([\d,]+(?:\.\d+)?)$/i)
  if (due) return `बाँकी · रू ${toNepaliDigits(due[1])}`

  const page = value.match(/^Page\s+(\d+)\s+of\s+(\d+)\s+·\s+(\d+)\s+total$/i)
  if (page) {
    return `पृष्ठ ${toNepaliDigits(page[1])} / ${toNepaliDigits(page[2])} · ${toNepaliDigits(page[3])} जम्मा`
  }

  const unitRules = [
    [/^(\d+)\s+total$/i, (n) => `${toNepaliDigits(n)} जम्मा`],
    [/^(\d+)\s+paid$/i, (n) => `${toNepaliDigits(n)} भुक्तानी`],
    [/^(\d+)\s+unpaid$/i, (n) => `${toNepaliDigits(n)} भुक्तानी बाँकी`],
    [/^(\d+)\s+unpaid bookings$/i, (n) => `${toNepaliDigits(n)} भुक्तानी बाँकी बुकिङ`],
    [/^(\d+)\s+upcoming$/i, (n) => `${toNepaliDigits(n)} आगामी`],
    [/^(\d+)\s+pending$/i, (n) => `${toNepaliDigits(n)} पेन्डिङ`],
    [/^(\d+)\s+pending review$/i, (n) => `${toNepaliDigits(n)} समीक्षा बाँकी`],
    [/^(\d+)\s+pending requests$/i, (n) => `${toNepaliDigits(n)} अनुरोध बाँकी`],
    [/^(\d+)\s+open$/i, (n) => `${toNepaliDigits(n)} खुला`],
    [/^(\d+)\s+active$/i, (n) => `${toNepaliDigits(n)} सक्रिय`],
    [/^(\d+)\s+active stays$/i, (n) => `${toNepaliDigits(n)} सक्रिय बसाइ`],
    [/^(\d+)\s+completed$/i, (n) => `${toNepaliDigits(n)} सम्पन्न`],
    [/^(\d+)\s+completed trips$/i, (n) => `${toNepaliDigits(n)} सम्पन्न यात्रा`],
    [/^(\d+)\s+completed stays$/i, (n) => `${toNepaliDigits(n)} सम्पन्न बसाइ`],
    [/^(\d+)\s+completed treks$/i, (n) => `${toNepaliDigits(n)} सम्पन्न ट्रेक`],
    [/^(\d+)\s+bookings$/i, (n) => `${toNepaliDigits(n)} बुकिङ`],
    [/^(\d+)\s+trips?$/i, (n) => `${toNepaliDigits(n)} यात्रा`],
    [/^(\d+)\s+users?$/i, (n) => `${toNepaliDigits(n)} प्रयोगकर्ता`],
    [/^(\d+)\s+saved$/i, (n) => `${toNepaliDigits(n)} सुरक्षित`],
    [/^(\d+)\s+items?$/i, (n) => `${toNepaliDigits(n)} वस्तु`],
    [/^(\d+)\s+months?$/i, (n) => `${toNepaliDigits(n)} महिना`],
    [/^(\d+)\s+listings?$/i, (n) => `${toNepaliDigits(n)} सूची`],
    [/^(\d+)%\s+score$/i, (n) => `${toNepaliDigits(n)}% अंक`],
    [/^(\d+)%\s+active$/i, (n) => `${toNepaliDigits(n)}% सक्रिय`],
    [/^(\d+)\s+provider\(s\)\s+awaiting review\.?$/i, (n) => `${toNepaliDigits(n)} प्रदायक समीक्षाको प्रतीक्षामा छन्।`],
    [/^(\d+)\s+hotels,\s*guides,\s*and activities listed\.?$/i, (n) => `${toNepaliDigits(n)} होटल, गाइड र गतिविधि सूचीकृत छन्।`],
    [/^(\d+)\s+registered users across all roles\.?$/i, (n) => `सबै भूमिकामा ${toNepaliDigits(n)} दर्ता प्रयोगकर्ता।`],
    [/^(\d+)\s+total catalog items$/i, (n) => `जम्मा ${toNepaliDigits(n)} सूची वस्तुहरू`],
    [/^(\d+)\s+destination\(s\)\s+and listings waiting\.?$/i, (n) => `${toNepaliDigits(n)} गन्तव्य र सूची प्रतीक्षामा छन्।`],
    [/^No\s+(open|reviewed|resolved|dismissed)\s+reports$/i, (s) => {
      const map = { open: 'खुला', reviewed: 'समीक्षा गरिएका', resolved: 'समाधान भएका', dismissed: 'अस्वीकृत' }
      return `कुनै ${map[s.toLowerCase()] || s} उजुरी छैन`
    }],
  ]
  for (const [re, format] of unitRules) {
    const m = value.match(re)
    if (m) return format(m[1])
  }

  const time = value.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (time) {
    const period = time[3].toUpperCase() === 'AM' ? 'बिहान' : 'अपराह्न'
    return `${toNepaliDigits(time[1])}:${toNepaliDigits(time[2])} ${period}`
  }

  const pct = value.match(/^(\d+(?:\.\d+)?)%$/)
  if (pct) return `${toNepaliDigits(pct[1])}%`

  const filed = value.match(/^(Filed|Updated)\s+(.+)$/i)
  if (filed) {
    const label = filed[1].toLowerCase() === 'filed' ? 'दर्ता' : 'अद्यावधिक'
    const datePart = translateDateTokens(filed[2]) || toNepaliDigits(filed[2])
    return `${label} ${datePart}`
  }

  const ratio = value.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+)$/)
  if (ratio) return `${toNepaliDigits(ratio[1])} / ${toNepaliDigits(ratio[2])}`

  return translateDateTokens(value)
}

function lookup(value) {
  const trimmed = normalize(value)
  if (!trimmed) return ''
  if (LOOKUP[trimmed]) return LOOKUP[trimmed]
  const lower = trimmed.toLowerCase()
  if (LOOKUP[lower]) return LOOKUP[lower]

  const split = trimmed.match(/^(.+?):\s+(.+)$/)
  if (split) {
    const left = lookup(split[1]) || lookup(`${split[1]}:`)
    const right = lookup(split[2])
    if (left && right) return `${left.replace(/:$/, '')}: ${right}`
  }

  return translatePattern(trimmed)
}

function translateTextNode(node, nepali) {
  const current = node.nodeValue
  if (current == null) return
  if (!nepali) {
    if (originals.has(node)) node.nodeValue = originals.get(node)
    return
  }
  if (/[\u0900-\u097F]/.test(current) && !/[A-Za-z]/.test(current)) return
  const source = originals.has(node) ? originals.get(node) : current
  const translated = lookup(source)
  if (!translated) return
  if (!originals.has(node)) originals.set(node, source)
  const leading = source.match(/^\s*/)?.[0] || ''
  const trailing = source.match(/\s*$/)?.[0] || ''
  const next = `${leading}${translated}${trailing}`
  if (node.nodeValue !== next) node.nodeValue = next
}

function translateAttrs(el, nepali) {
  if (!(el instanceof Element)) return
  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue
    const key = `data-gd-en-${attr}`
    if (!nepali) {
      const original = el.getAttribute(key)
      if (original != null) {
        el.setAttribute(attr, original)
        el.removeAttribute(key)
      }
      continue
    }
    const current = el.getAttribute(attr) || ''
    const source = el.getAttribute(key) || current
    const translated = lookup(source)
    if (!translated) continue
    if (!el.hasAttribute(key)) el.setAttribute(key, source)
    if (el.getAttribute(attr) !== translated) el.setAttribute(attr, translated)
  }
}

function walk(root, nepali) {
  if (!root) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement
      if (!parent) return NodeFilter.FILTER_REJECT
      const tag = parent.tagName
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE'].includes(tag)) {
        return NodeFilter.FILTER_REJECT
      }
      if (parent.closest('[data-no-translate], [translate="no"]')) {
        return NodeFilter.FILTER_REJECT
      }
      return NodeFilter.FILTER_ACCEPT
    },
  })
  let node = walker.nextNode()
  while (node) {
    translateTextNode(node, nepali)
    node = walker.nextNode()
  }
  if (root instanceof Element) translateAttrs(root, nepali)
  root.querySelectorAll?.('*').forEach((el) => translateAttrs(el, nepali))
}

export default function NepaliDomBridge() {
  const { isNepali } = useLanguage()
  const location = useLocation()

  useEffect(() => {
    const root = document.body
    let frame = 0
    const apply = () => walk(root, isNepali)
    apply()
    frame = requestAnimationFrame(apply)

    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(apply)
    })

    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    })

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [isNepali, location.pathname, location.search])

  return null
}
