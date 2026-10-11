import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Pencil } from 'lucide-react'

/**
 * In-app replacement for window.confirm / window.prompt.
 * Render conditionally; resolves through onConfirm / onCancel.
 */
export default function ConfirmDialog({
  open = true,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  /** When set, shows a text field and passes its value to onConfirm. */
  inputLabel,
  inputValue = '',
  inputPlaceholder = '',
  requireInput = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  const [value, setValue] = useState(inputValue)
  const inputRef = useRef(null)
  const confirmRef = useRef(null)

  useEffect(() => {
    if (open) setValue(inputValue)
  }, [open, inputValue])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCancel?.()
    }
    document.addEventListener('keydown', onKeyDown)
    const focusTarget = inputLabel ? inputRef.current : confirmRef.current
    focusTarget?.focus()
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, inputLabel, onCancel])

  if (!open) return null

  const neutral = tone !== 'danger'
  const Icon = inputLabel ? Pencil : AlertTriangle

  const submit = (event) => {
    event?.preventDefault?.()
    if (requireInput && !value.trim()) return
    onConfirm?.(inputLabel ? value.trim() : undefined)
  }

  return (
    <div
      className="gd-confirm-backdrop"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel?.()
      }}
    >
      <form className="gd-confirm" onSubmit={submit}>
        <div className="gd-confirm-body">
          <span className={`gd-confirm-icon${neutral ? ' is-neutral' : ''}`}>
            <Icon className="h-5 w-5" />
          </span>
          <h2>{title}</h2>
          {message ? <p>{message}</p> : null}
          {inputLabel ? (
            <input
              ref={inputRef}
              className="gd-confirm-input"
              value={value}
              placeholder={inputPlaceholder}
              aria-label={inputLabel}
              onChange={(e) => setValue(e.target.value)}
            />
          ) : null}
        </div>
        <div className="gd-confirm-actions">
          <button type="button" onClick={() => onCancel?.()} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="submit"
            className={`is-primary${neutral ? ' is-neutral' : ''}`}
            disabled={loading || (requireInput && !value.trim())}
          >
            {loading ? 'Working…' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  )
}
