import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Flag, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useAuthPrompt } from '../../context/AuthPromptContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { uploadTicketImages } from '../../utils/uploadImage'
import TicketImageField from '../support/TicketImageField'
import './reportListing.css'

const QUICK_REASONS = [
  'Inaccurate info',
  'Scam or fraud',
  'Safety concern',
  'Inappropriate content',
  'Other',
]

export default function ReportListingButton({
  type,
  targetId,
  targetName = '',
  className = '',
  iconClassName = 'h-4 w-4',
  showLabel = false,
}) {
  const { token, isAuthenticated, user } = useAuth()
  const { openAuthPrompt } = useAuthPrompt()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [images, setImages] = useState([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) setOpen(false)
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, busy])

  if (!targetId) return null

  const openModal = () => {
    if (!isAuthenticated) {
      openAuthPrompt({
        title: `Log in to report this ${type}`,
        message: `Sign in with a tourist account to submit a report for ${targetName || `this ${type}`}.`,
      })
      return
    }
    if (user?.role !== 'tourist') {
      toast.info(`Only tourist accounts can report a ${type}`)
      return
    }
    setOpen(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!reason.trim()) {
      toast.error('Please enter a reason')
      return
    }
    setBusy(true)
    let uploaded = []
    try {
      uploaded = await uploadTicketImages(images, token)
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
        images: uploaded,
      },
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not submit report')
      return
    }
    toast.success('Report submitted — our admin team will review it')
    setOpen(false)
    setReason('')
    setDetails('')
    setImages([])
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        aria-label={`Report this ${type}`}
        title={`Report this ${type}`}
        className={className}
      >
        <Flag className={iconClassName} strokeWidth={1.75} />
        {showLabel ? <span>Report</span> : null}
      </button>

      {open
        ? createPortal(
            <div
              className="gd-report-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="gd-report-dialog-title"
              onClick={() => {
                if (!busy) setOpen(false)
              }}
            >
              <div
                className="gd-report-modal"
                onClick={(e) => e.stopPropagation()}
              >
                <header className="gd-report-head">
                  <div>
                    <p className="gd-report-kicker">Report {type}</p>
                    <h2 id="gd-report-dialog-title" className="gd-report-title">
                      {targetName || `Report this ${type}`}
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="gd-report-close"
                    aria-label="Close report dialog"
                    disabled={busy}
                    onClick={() => setOpen(false)}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </header>

                <form onSubmit={handleSubmit} className="gd-report-form">
                  <div className="gd-report-field">
                    <span>Quick reason</span>
                    <div className="gd-report-chips">
                      {QUICK_REASONS.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setReason(item === 'Other' ? '' : item)}
                          className={`gd-report-chip${reason === item ? ' is-on' : ''}`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="gd-report-field">
                    <span>Reason</span>
                    <input
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder={`Why are you reporting this ${type}?`}
                      className="gd-report-input"
                    />
                  </label>

                  <label className="gd-report-field">
                    <span>Details (optional)</span>
                    <textarea
                      rows={3}
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Share anything that helps our team investigate"
                      className="gd-report-textarea"
                    />
                  </label>

                  <TicketImageField
                    files={images}
                    onChange={setImages}
                    disabled={busy}
                    label="Evidence images (optional)"
                  />

                  <div className="gd-report-foot">
                    <button
                      type="button"
                      className="gd-report-btn is-ghost"
                      disabled={busy}
                      onClick={() => setOpen(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="gd-report-btn is-danger"
                      disabled={busy}
                    >
                      {busy ? 'Submitting…' : 'Submit report'}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  )
}
