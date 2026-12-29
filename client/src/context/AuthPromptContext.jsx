import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { Lock, LogIn, X } from 'lucide-react'
import '../components/auth/authPrompt.css'

const AuthPromptContext = createContext(null)

export function safeInternalPath(raw) {
  const value = String(raw || '').trim()
  if (!value.startsWith('/') || value.startsWith('//')) return ''
  if (/^\/(login|signup|forgot-password|reset-password|verify-email)\b/i.test(value)) {
    return ''
  }
  return value
}

export function AuthPromptProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [prompt, setPrompt] = useState(null)

  const closeAuthPrompt = useCallback(() => setPrompt(null), [])

  const openAuthPrompt = useCallback(
    ({ title = 'Log in required', message = 'Please log in to continue.', redirectTo } = {}) => {
      const fallback = `${location.pathname}${location.search}${location.hash}`
      const target = safeInternalPath(redirectTo || fallback)
      setPrompt({ title, message, redirectTo: target })
    },
    [location.pathname, location.search, location.hash]
  )

  useEffect(() => {
    if (!prompt) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') closeAuthPrompt()
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [prompt, closeAuthPrompt])

  const goTo = (basePath) => {
    const next = prompt?.redirectTo || ''
    closeAuthPrompt()
    navigate(next ? `${basePath}?next=${encodeURIComponent(next)}` : basePath)
  }

  return (
    <AuthPromptContext.Provider value={{ openAuthPrompt, closeAuthPrompt }}>
      {children}
      {prompt
        ? createPortal(
            <div
              className="gd-authprompt-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="gd-authprompt-title"
              onClick={closeAuthPrompt}
            >
              <div
                className="gd-authprompt-modal"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="gd-authprompt-close"
                  aria-label="Close"
                  onClick={closeAuthPrompt}
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="gd-authprompt-icon">
                  <Lock className="h-5 w-5" />
                </div>
                <h2 id="gd-authprompt-title" className="gd-authprompt-title">
                  {prompt.title}
                </h2>
                <p className="gd-authprompt-msg">{prompt.message}</p>
                <div className="gd-authprompt-actions">
                  <button
                    type="button"
                    className="gd-authprompt-btn is-ghost"
                    onClick={closeAuthPrompt}
                  >
                    Not now
                  </button>
                  <button
                    type="button"
                    className="gd-authprompt-btn is-primary"
                    onClick={() => goTo('/login')}
                  >
                    <LogIn className="h-4 w-4" />
                    Log in
                  </button>
                </div>
                <p className="gd-authprompt-signup">
                  New to GhumDhim?{' '}
                  <button type="button" onClick={() => goTo('/signup')}>
                    Create an account
                  </button>
                </p>
              </div>
            </div>,
            document.body
          )
        : null}
    </AuthPromptContext.Provider>
  )
}

export function useAuthPrompt() {
  const ctx = useContext(AuthPromptContext)
  if (!ctx) {
    throw new Error('useAuthPrompt must be used inside AuthPromptProvider')
  }
  return ctx
}
