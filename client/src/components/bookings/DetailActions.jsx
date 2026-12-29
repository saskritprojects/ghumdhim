import { useState } from 'react'
import { MessageCircle, Heart, Flag } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useAuthPrompt } from '../../context/AuthPromptContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { canUseWishlist } from '../../utils/wishlist'
import Button from '../ui/Button'
import TicketImageField from '../support/TicketImageField'
import { uploadTicketImages } from '../../utils/uploadImage'

/** Start chat / wishlist / report actions for hotel, guide & activity detail sidebars */
export default function DetailActions({
  type,
  targetId,
  className = '',
}) {
  const { token, isAuthenticated, user } = useAuth()
  const { openAuthPrompt } = useAuthPrompt()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [reportImages, setReportImages] = useState([])
  const showWishlist = canUseWishlist(user?.role)

  if (!targetId) return null

  const startChat = async () => {
    if (!isAuthenticated) {
      openAuthPrompt({
        title: 'Log in to chat',
        message: `Sign in with a tourist account to message this ${type}.`,
      })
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
    if (!isAuthenticated) {
      openAuthPrompt({
        title: 'Log in to save items',
        message: 'Sign in with a tourist account to save listings to your wishlist.',
      })
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Wishlist is for tourist accounts')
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
    if (!isAuthenticated) {
      openAuthPrompt({
        title: `Log in to report this ${type}`,
        message: `Sign in with a tourist account to submit a report for this ${type}.`,
      })
      return
    }
    if (user?.role !== 'tourist') {
      toast.info(`Only tourist accounts can report a ${type}`)
      return
    }
    if (!reason.trim()) {
      toast.error('Please give a reason')
      return
    }
    setBusy(true)
    let images = []
    try {
      images = await uploadTicketImages(reportImages, token)
    } catch (err) {
      setBusy(false)
      toast.error(err.message || 'Could not upload image')
      return
    }
    const { ok, data } = await apiFetch('/api/reports', {
      method: 'POST',
      token,
      body: {
        targetType: type,
        targetId,
        reason: reason.trim(),
        details: details.trim(),
        images,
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
    setReportImages([])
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
        <form onSubmit={submitReport} className="gd-rpt-form">
          <p className="gd-rpt-title">Report this {type}</p>
          <input
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason"
            className="gd-rpt-input"
          />
          <textarea
            rows={2}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Details (optional)"
            className="gd-rpt-textarea"
          />
          <TicketImageField
            files={reportImages}
            onChange={setReportImages}
            disabled={busy}
            label="Attach images"
          />
          <Button type="submit" size="sm" disabled={busy}>
            Submit report
          </Button>
        </form>
      ) : null}
    </div>
  )
}
