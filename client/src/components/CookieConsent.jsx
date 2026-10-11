import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Cookie } from 'lucide-react'
import Button from './ui/Button'

const STORAGE_KEY = 'ghumdhim_cookie_consent'

export default function CookieConsent() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (!saved) setVisible(true)
    } catch {
      setVisible(true)
    }
  }, [])

  const save = (value) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ status: value, at: new Date().toISOString() })
      )
    } catch {
      /* ignore */
    }
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-[100] p-gd-4 sm:p-gd-6"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-gd-4 rounded-gd-xl border border-line bg-white p-gd-5 shadow-gd-search sm:flex-row sm:items-center sm:p-gd-6">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Cookie className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="gd-h4 text-ink">We use cookies</p>
          <p className="gd-body-sm mt-1 text-muted">
            GhumDhim uses cookies to keep you signed in, remember preferences,
            improve travel planning, and store your choice to always allow
            location. See our{' '}
            <Link to="/privacy" className="font-semibold text-brand">
              Privacy Policy
            </Link>{' '}
            for details.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            className="h-10 px-4"
            onClick={() => save('declined')}
          >
            Decline
          </Button>
          <Button
            type="button"
            className="h-10 px-4"
            onClick={() => save('accepted')}
          >
            Accept Cookies
          </Button>
        </div>
      </div>
    </div>
  )
}
