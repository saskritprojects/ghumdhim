import { useState } from 'react'
import { MessageCircle, Heart, Flag } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { canUseWishlist } from '../../utils/wishlist'
import Button from '../ui/Button'

/** Start chat / wishlist / report actions for hotel, guide & activity detail sidebars */
export default function DetailActions({
  type,
  targetId,
  className = '',
}) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const showWishlist = canUseWishlist(user?.role)

  if (!targetId) return null

  const startChat = async () => {
    if (!isAuthenticated) {
      toast.info('Log in to chat')
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Chat from a tourist account')
      return
    }
    setBusy(true)
    const body =
      type === 'hotel' ? { hotelId: targetId } : { guideId: targetId }
    const { ok, data } = await apiFetch('/api/chat/conversations', {
      method: 'POST',
      token,
      body,
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not start chat')
      return
    }
    toast.success('Conversation ready')
    window.location.href = '/tourist/chat'
  }

  const addWishlist = async () => {
    if (!isAuthenticated || user?.role !== 'tourist') {
      toast.info('Log in as a tourist to save items')
      return
    }
    setBusy(true)
    const { ok, data } = await apiFetch('/api/wishlist', {
      method: 'POST',
      token,
      body: { itemType: type, itemId: targetId },
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not save')
      return
    }
    toast.success('Saved to wishlist')
  }

  const submitReport = async (e) => {
    e.preventDefault()
    if (!isAuthenticated || user?.role !== 'tourist') {
      toast.info('Log in as a tourist to report')
      return
    }
    if (!reason.trim()) {
      toast.error('Please give a reason')
      return
    }
    setBusy(true)
    const { ok, data } = await apiFetch('/api/reports', {
      method: 'POST',
      token,
      body: {
        targetType: type,
        targetId,
        reason: reason.trim(),
        details: details.trim(),
      },
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not submit report')
      return
    }
    toast.success('Report submitted — thank you')
    setShowReport(false)
    setReason('')
    setDetails('')
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex gap-2">
        {(type === 'hotel' || type === 'guide') && (
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1"
            disabled={busy}
            onClick={startChat}
          >
            <MessageCircle className="mr-1.5 h-4 w-4" />
            Chat
          </Button>
        )}
        {showWishlist ? (
          <Button
            type="button"
            variant="ghost"
            className="h-11 flex-1"
            disabled={busy}
            onClick={addWishlist}
          >
            <Heart className="mr-1.5 h-4 w-4" />
            Wishlist
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className="h-11 px-3"
          disabled={busy}
          onClick={() => setShowReport((v) => !v)}
          aria-label="Report listing"
        >
          <Flag className="h-4 w-4" />
        </Button>
      </div>
      {showReport ? (
        <form
          onSubmit={submitReport}
          className="rounded-gd-lg border border-line bg-surface p-3"
        >
          <p className="gd-label text-ink">Report this {type}</p>
          <input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason"
            className="mt-2 h-10 w-full rounded-gd-md border border-line px-2.5 text-[13px]"
          />
          <textarea
            rows={2}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Details (optional)"
            className="mt-2 w-full rounded-gd-md border border-line px-2.5 py-2 text-[13px]"
          />
          <Button type="submit" size="sm" className="mt-2" disabled={busy}>
            Submit report
          </Button>
        </form>
      ) : null}
    </div>
  )
}
