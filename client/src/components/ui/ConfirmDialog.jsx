import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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
  inputMultiline = false,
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

  return createPortal(
    <div
      className="gd-cdlg-backdrop"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel?.()
      }}
    >
      <div className="gd-cdlg" role="document">
        <div className="gd-cdlg-body">
          <div className="gd-cdlg-head">
            <span className={`gd-cdlg-icon${neutral ? ' is-neutral' : ''}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="gd-cdlg-copy">
              <h2 className="gd-cdlg-title">{title}</h2>
              {message ? <p className="gd-cdlg-msg">{message}</p> : null}
            </div>
          </div>
          {inputLabel ? (
            inputMultiline ? (
              <textarea
                ref={inputRef}
                className="gd-cdlg-input is-multiline"
                value={value}
                placeholder={inputPlaceholder}
                aria-label={inputLabel}
                rows={4}
                maxLength={500}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e)
                }}
              />
            ) : (
              <input
                ref={inputRef}
                className="gd-cdlg-input"
                value={value}
                placeholder={inputPlaceholder}
                aria-label={inputLabel}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submit(e)
                }}
              />
            )
          ) : null}
        </div>
        <div className="gd-cdlg-actions">
          <button
            type="button"
            className="gd-cdlg-btn"
            onClick={() => onCancel?.()}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={`gd-cdlg-btn is-ok${neutral ? ' is-neutral' : ''}`}
            disabled={loading || (requireInput && !value.trim())}
            onClick={submit}
          >
            {loading ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
