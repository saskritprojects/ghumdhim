import { useState } from 'react'
import { Sparkles, Loader2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import ConfirmDialog from './ConfirmDialog'

/**
 * AI draft filler for provider and admin forms.
 * Never saves — only calls onApply(copy) after optional overwrite confirmation.
 */
export default function GenerateListingCopyButton({
  entityType,
  fields,
  getDraft,
  onApply,
  label = 'Generate with AI',
  className = '',
}) {
  const { token } = useAuth()
  const toast = useToast()
  const [loading, setLoading] = useState(false)
  const [pendingCopy, setPendingCopy] = useState(null)
  const [pendingMeta, setPendingMeta] = useState(null)

  const applyCopy = (copy, meta) => {
    onApply?.(copy)
    if (meta?.warning) toast.info(meta.warning)
    else if (meta?.provider === 'rules') {
      toast.info('AI unavailable — applied template draft you can edit')
    } else {
      toast.success('AI draft applied — review before saving')
    }
  }

  const handleClick = async () => {
    if (loading) return
    const draft = typeof getDraft === 'function' ? getDraft() : {}
    if (!draft?.name && !draft?.title && !draft?.destination && !draft?.location) {
      toast.info('Add a name or place first so AI has context')
      return
    }

    setLoading(true)
    const { ok, data } = await apiFetch('/api/ai/listing-copy', {
      method: 'POST',
      token,
      body: { entityType, fields, draft },
    })
    setLoading(false)

    if (!ok) {
      toast.error(data?.message || 'Could not generate copy')
      return
    }

    const copy = data?.copy || {}
    const hasExisting = (fields || Object.keys(copy)).some((key) => {
      const current = draft[key]
      if (Array.isArray(current)) return current.length > 0
      return String(current || '').trim().length > 0
    })

    const meta = { warning: data?.warning, provider: data?.provider }
    if (hasExisting) {
      setPendingCopy(copy)
      setPendingMeta(meta)
      return
    }

    applyCopy(copy, meta)
  }

  return (
    <>
      <button
        type="button"
        className={`gd-ai-gen-btn ${className}`.trim()}
        onClick={handleClick}
        disabled={loading}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Sparkles className="h-3.5 w-3.5" />
        )}
        {loading ? 'Generating…' : label}
      </button>

      <ConfirmDialog
        open={Boolean(pendingCopy)}
        title="Replace existing text?"
        message="Some text fields already have content. Replace them with the AI draft?"
        confirmLabel="Replace"
        cancelLabel="Keep current text"
        tone="neutral"
        onCancel={() => {
          setPendingCopy(null)
          setPendingMeta(null)
        }}
        onConfirm={() => {
          applyCopy(pendingCopy, pendingMeta)
          setPendingCopy(null)
          setPendingMeta(null)
        }}
      />
    </>
  )
}
