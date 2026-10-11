import { useCallback, useEffect, useState } from 'react'
import { ShieldAlert, RefreshCw } from 'lucide-react'
import Button from './ui/Button'
import { detectBlockingIssue, isBraveBrowser } from '../utils/detectAdBlocker'
import { ADBLOCK_ISSUE_EVENT } from '../utils/adblockEvents'

const STORAGE_KEY = 'ghumdhim_adblock_dismissed'

export default function AdBlockerModal() {
  const [visible, setVisible] = useState(false)
  const [checking, setChecking] = useState(false)
  const [isBrave, setIsBrave] = useState(false)

  const dismiss = useCallback((persist = true) => {
    if (persist) {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ at: new Date().toISOString() })
        )
      } catch {
        /* ignore */
      }
    }
    setVisible(false)
    // Also hide the early HTML fallback overlay if present.
    document.getElementById('gd-adblock-fallback')?.remove()
  }, [])

  const showIfNeeded = useCallback(async ({ force = false } = {}) => {
    if (!force) {
      try {
        if (localStorage.getItem(STORAGE_KEY)) return
      } catch {
        /* ignore */
      }
    }

    setChecking(true)
    try {
      const brave = await isBraveBrowser()
      setIsBrave(brave)

      if (force) {
        setVisible(true)
        document.getElementById('gd-adblock-fallback')?.remove()
        return
      }

      const result = await detectBlockingIssue()
      setIsBrave(result.isBrave)

      // Show whenever a blocker/Shields is interfering — not only Google auth.
      if (result.blocked) {
        setVisible(true)
        document.getElementById('gd-adblock-fallback')?.remove()
      }
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      showIfNeeded({ force: false })
    }, 400)

    const onIssue = () => showIfNeeded({ force: true })
    window.addEventListener(ADBLOCK_ISSUE_EVENT, onIssue)

    // If the early HTML detector already flagged a problem, open immediately.
    if (window.__GHUMDHIM_ADBLOCK__) {
      showIfNeeded({ force: true })
    }

    return () => {
      clearTimeout(timer)
      window.removeEventListener(ADBLOCK_ISSUE_EVENT, onIssue)
    }
  }, [showIfNeeded])

  const handleRecheck = async () => {
    setChecking(true)
    try {
      const result = await detectBlockingIssue()
      setIsBrave(result.isBrave)

      if (!result.blocked) {
        try {
          localStorage.removeItem(STORAGE_KEY)
        } catch {
          /* ignore */
        }
        dismiss(true)
        window.location.reload()
        return
      }

      setVisible(true)
    } finally {
      setChecking(false)
    }
  }

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="adblock-title"
      aria-describedby="adblock-desc"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-ink/45 p-gd-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-md rounded-gd-xl border border-line bg-white p-gd-6 shadow-gd-search sm:p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>

        <h2 id="adblock-title" className="text-center text-xl font-bold text-ink">
          {isBrave ? 'Turn down Brave Shields' : 'Please turn off your ad blocker'}
        </h2>

        <p id="adblock-desc" className="gd-body-sm mt-3 text-center text-muted">
          {isBrave
            ? 'Brave Shields are blocking fonts / Google sign-in and can leave this page looking blank. Disable Shields for this site, then refresh.'
            : 'An ad blocker is interfering with GhumDhim (fonts, Google sign-in, and page content). Disable it for this site, then refresh.'}
        </p>

        <ol className="gd-body-sm mt-4 list-decimal space-y-1.5 rounded-gd-lg bg-brand-soft/40 px-5 py-4 pl-8 text-ink">
          {isBrave ? (
            <>
              <li>Click the Brave lion icon in the address bar</li>
              <li>Set Shields to <strong>Down</strong> for this site</li>
              <li>Click &quot;I turned it off&quot; below</li>
            </>
          ) : (
            <>
              <li>Open your ad blocker extension</li>
              <li>Pause it or allow this site</li>
              <li>Click &quot;I turned it off&quot; below</li>
            </>
          )}
        </ol>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            type="button"
            className="h-11 px-5"
            disabled={checking}
            onClick={handleRecheck}
          >
            <RefreshCw
              className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`}
            />
            {checking ? 'Checking...' : 'I turned it off'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 px-5"
            onClick={() => dismiss(true)}
          >
            Continue anyway
          </Button>
        </div>
      </div>
    </div>
  )
}
