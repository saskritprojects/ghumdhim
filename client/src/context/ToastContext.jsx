import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import { CheckCircle2, XCircle, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

let toastId = 0

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const EXIT_MS = 200

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const closeToast = useCallback(
    (id) => {
      // If already closing, ignore.
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, closing: true } : t)))

      window.setTimeout(() => {
        removeToast(id)
      }, EXIT_MS)
    },
    [removeToast]
  )

  const addToast = useCallback(
    (message, type = 'info', duration = 3500) => {
      const id = ++toastId
      const text =
        typeof message === 'string'
          ? message
          : message?.message ||
            (message != null ? JSON.stringify(message) : 'Something went wrong')
      setToasts((prev) => [...prev, { id, message: text, type, closing: false }])
      if (duration > 0) {
        setTimeout(() => closeToast(id), Math.max(0, duration - EXIT_MS))
      }
      return id
    },
    [closeToast]
  )

  const toast = useMemo(
    () => ({
      success: (message, duration) => addToast(message, 'success', duration),
      error: (message, duration) => addToast(message, 'error', duration),
      info: (message, duration) => addToast(message, 'info', duration),
    }),
    [addToast]
  )

  const styles = {
    success: 'border-brand/30 bg-panel text-ink',
    error: 'border-red-200 bg-panel text-ink',
    info: 'border-logo-blue/20 bg-panel text-ink',
  }

  const icons = {
    success: <CheckCircle2 className="h-5 w-5 shrink-0 text-brand" />,
    error: <XCircle className="h-5 w-5 shrink-0 text-red-500" />,
    info: <Info className="h-5 w-5 shrink-0 text-logo-blue" />,
  }

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed left-1/2 top-20 z-[100] flex w-[calc(100vw-1.5rem)] max-w-sm -translate-x-1/2 flex-col gap-2 sm:w-[calc(100vw-3rem)] lg:left-auto lg:right-6 lg:top-24 lg:w-full lg:max-w-sm lg:translate-x-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={[
              'gd-toast pointer-events-auto flex items-start gap-3 rounded-gd-lg border px-4 py-3 shadow-gd-card',
              styles[t.type],
              t.closing ? 'gd-toast-out' : 'gd-toast-in',
            ].join(' ')}
            role="status"
          >
            {icons[t.type]}
            <p className="gd-body-sm flex-1 font-medium leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => closeToast(t.id)}
              className="rounded-md p-0.5 text-muted hover:text-ink transition"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
