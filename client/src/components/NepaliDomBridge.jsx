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
  const money = value.match(/^(NPR|Rs\.?)\s*([\d,]+(?:\.\d+)?)$/i)
  if (money) return `रू ${toNepaliDigits(money[2])}`

  const paid = value.match(/^Paid NPR\s*([\d,]+(?:\.\d+)?)(.*)$/i)
  if (paid) return `भुक्तानी भयो रू ${toNepaliDigits(paid[1])}${paid[2] || ''}`

  const due = value.match(/^Due · NPR\s*([\d,]+(?:\.\d+)?)$/i)
  if (due) return `बाँकी · रू ${toNepaliDigits(due[1])}`

  const page = value.match(/^Page\s+(\d+)\s+of\s+(\d+)\s+·\s+(\d+)\s+total$/i)
  if (page) {
    return `पृष्ठ ${toNepaliDigits(page[1])} / ${toNepaliDigits(page[2])} · ${toNepaliDigits(page[3])} जम्मा`
  }

  const total = value.match(/^(\d+)\s+total$/i)
  if (total) return `${toNepaliDigits(total[1])} जम्मा`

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
