import { Globe } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'

export default function LanguageSwitcher({ className = '', compact = false }) {
  const { language, isNepali, setLanguage, toggleLanguage } = useLanguage()
  const toast = useToast()

  const handleSelect = (lang) => {
    if (lang === language) return
    setLanguage(lang)
    if (toast) {
      toast.info(lang === 'ne' ? 'भाषा नेपालीमा परिवर्तन भयो (Nepali enabled)' : 'Language switched to English')
    }
  }

  const handleToggle = () => {
    const next = isNepali ? 'en' : 'ne'
    toggleLanguage()
    if (toast) {
      toast.info(next === 'ne' ? 'भाषा नेपालीमा परिवर्तन भयो (Nepali enabled)' : 'Language switched to English')
    }
  }

  if (compact) {
    return (
      <div
        className={`gd-lang-switcher-compact-wrap ${className}`.trim()}
        data-no-translate
        translate="no"
      >
        <button
          type="button"
          onClick={handleToggle}
          className="gd-lang-switcher-pill"
          aria-label={isNepali ? 'Switch to English' : 'नेपाली भाषामा स्विच गर्नुहोस्'}
          title={isNepali ? 'Switch to English' : 'नेपालीमा स्विच गर्नुहोस्'}
        >
          <span className="gd-lang-flag" aria-hidden="true">
            {isNepali ? '🇳🇵' : '🇬🇧'}
          </span>
          <span className="gd-lang-code">
            {isNepali ? 'नेपाली' : 'EN'}
          </span>
        </button>
      </div>
    )
  }

  return (
    <div
      className={`gd-lang-switcher-segmented ${className}`.trim()}
      role="group"
      aria-label="Language selection"
      data-no-translate
      translate="no"
    >
      <button
        type="button"
        onClick={() => handleSelect('en')}
        className={`gd-lang-segment ${!isNepali ? 'is-active' : ''}`}
        aria-pressed={!isNepali}
        title="English"
      >
        <span className="gd-lang-flag">🇬🇧</span>
        <span>EN</span>
      </button>
      <button
        type="button"
        onClick={() => handleSelect('ne')}
        className={`gd-lang-segment ${isNepali ? 'is-active' : ''}`}
        aria-pressed={isNepali}
        title="नेपाली (Nepali)"
      >
        <span className="gd-lang-flag">🇳🇵</span>
        <span>नेपाली</span>
      </button>
    </div>
  )
}
