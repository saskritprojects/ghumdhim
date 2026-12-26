import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { TRANSLATIONS, toNepaliDigits } from './translations'

const STORAGE_KEY = 'ghumdhim_lang'
const LanguageContext = createContext(null)

function readStoredLanguage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'en' || stored === 'ne') return stored
  } catch {
    /* ignore */
  }
  return 'en'
}

/**
 * Apply cookie and HTML attributes for language synchronization.
 */
function applyLanguageAttributes(lang) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang
  document.documentElement.setAttribute('data-lang', lang)

  // Configure googtrans cookie so Google Translate bridge can auto-translate dynamic content
  try {
    const cookieVal = lang === 'ne' ? '/en/ne' : '/en/en'
    document.cookie = `googtrans=${cookieVal}; path=/; max-age=31536000`
    document.cookie = `googtrans=${cookieVal}; path=/; domain=${window.location.hostname}; max-age=31536000`
  } catch {
    /* ignore */
  }
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => readStoredLanguage())

  useEffect(() => {
    applyLanguageAttributes(language)
    try {
      localStorage.setItem(STORAGE_KEY, language)
    } catch {
      /* ignore */
    }

    // Dispatch global event for non-react or external handlers
    window.dispatchEvent(new CustomEvent('ghumdhim_language_changed', { detail: { language } }))
  }, [language])

  const setLanguage = useCallback((nextLang) => {
    const valid = nextLang === 'ne' ? 'ne' : 'en'
    setLanguageState(valid)
  }, [])

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === 'ne' ? 'en' : 'ne'))
  }, [])

  const isNepali = language === 'ne'

  /**
   * Translate function. Returns translated string if in Nepali mode, otherwise key/fallback.
   */
  const t = useCallback(
    (key, defaultText) => {
      if (!isNepali) {
        return defaultText !== undefined ? defaultText : key
      }
      if (!key) return defaultText || ''
      const trimmed = String(key)
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
      if (TRANSLATIONS[trimmed]) return TRANSLATIONS[trimmed]

      // Lowercase lookup fallback
      const lower = trimmed.toLowerCase()
      if (TRANSLATIONS[lower]) return TRANSLATIONS[lower]

      return defaultText !== undefined ? defaultText : key
    },
    [isNepali]
  )

  /**
   * Number formatting helper (e.g. 123 -> १२३ in Nepali)
   */
  const tNumber = useCallback(
    (num) => {
      if (!isNepali) return String(num ?? '')
      return toNepaliDigits(num)
    },
    [isNepali]
  )

  /**
   * Money formatting helper (e.g. NPR 1,200 -> रू १,२०० in Nepali)
   */
  const tMoney = useCallback(
    (val) => {
      const n = Number(val || 0)
      if (!isNepali) {
        return `NPR ${n.toLocaleString()}`
      }
      return `रू ${toNepaliDigits(n.toLocaleString())}`
    },
    [isNepali]
  )

  const value = useMemo(
    () => ({
      language,
      lang: language,
      isNepali,
      setLanguage,
      toggleLanguage,
      t,
      tNumber,
      tMoney,
      toNepaliDigits: tNumber,
    }),
    [language, isNepali, setLanguage, toggleLanguage, t, tNumber, tMoney]
  )

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    // Graceful fallback if used outside Provider
    return {
      language: 'en',
      lang: 'en',
      isNepali: false,
      setLanguage: () => {},
      toggleLanguage: () => {},
      t: (k, d) => (d !== undefined ? d : k),
      tNumber: (n) => String(n ?? ''),
      tMoney: (v) => `NPR ${Number(v || 0).toLocaleString()}`,
      toNepaliDigits: (n) => String(n ?? ''),
    }
  }
  return ctx
}
