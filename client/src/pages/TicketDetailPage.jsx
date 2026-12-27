import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  LoaderCircle,
  Send,
  Ticket,
  Lock,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import Button from '../components/ui/Button'
import { useToast } from '../context/ToastContext'
import { apiFetch } from '../utils/api'
import TicketAttachmentList from '../components/support/TicketAttachmentList'

function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusTone(status) {
  if (status === 'resolved') return 'is-ok'
  if (status === 'closed') return 'is-muted'
  if (status === 'in_progress') return 'is-busy'
  return 'is-open'
}

export default function TicketDetailPage() {
  const { ticketNumber } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const key = searchParams.get('key') || searchParams.get('t') || ''
  const emailQ = searchParams.get('email') || ''

  const [ticket, setTicket] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [unlock, setUnlock] = useState({
    ticketNumber: ticketNumber || '',
    email: emailQ,
  })

  const closed = ['closed', 'resolved'].includes(ticket?.status)

  const messages = useMemo(() => {
    if (!ticket) return []
    if (Array.isArray(ticket.replies) && ticket.replies.length) {
      return ticket.replies
    }
    return [
      {
        role: 'user',
        authorName: ticket.guestName || 'You',
        body: ticket.message,
        attachments: ticket.attachments || [],
        createdAt: ticket.createdAt,
      },
    ]
  }, [ticket])

  const load = useCallback(async () => {
    if (!ticketNumber) return
    setLoading(true)
    setError('')
    const qs = new URLSearchParams()
    if (key) qs.set('key', key)
    if (emailQ) qs.set('email', emailQ)
    const query = qs.toString()
    const { ok, data, status } = await apiFetch(
      `/api/tickets/${encodeURIComponent(ticketNumber)}${query ? `?${query}` : ''}`
    )
    setLoading(false)
    if (!ok) {
      setTicket(null)
      setError(
        status === 403
          ? 'This ticket link is private. Use the email link, or unlock with ticket number + email.'
          : data?.message || 'Ticket not found'
      )
      return
    }
    setTicket(data?.ticket || null)
  }, [ticketNumber, key, emailQ])

  useEffect(() => {
    load()
  }, [load])

  const handleUnlock = async (e) => {
    e.preventDefault()
    setBusy(true)
    const { ok, data } = await apiFetch('/api/tickets/track', {
      method: 'POST',
      body: {
        ticketNumber: unlock.ticketNumber.trim() || ticketNumber,
        email: unlock.email.trim(),
      },
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not unlock ticket')
      return
    }
    const t = data?.ticket
    if (t?.accessToken) {
      setSearchParams({ key: t.accessToken })
      setTicket(t)
      setError('')
      toast.success('Ticket unlocked')
    }
  }

  const sendReply = async (e) => {
    e.preventDefault()
    if (!reply.trim() || !ticket) return
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/tickets/${encodeURIComponent(ticket.ticketNumber)}/replies`,
      {
        method: 'POST',
        body: {
          body: reply.trim(),
          key,
          email: emailQ || ticket.guestEmail,
        },
      }
    )
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not send reply')
      return
    }
    setTicket(data?.ticket || ticket)
    setReply('')
    toast.success('Reply sent')
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="gd-tp gd-tp--detail">
        <Container wide>
          <Link to="/tickets" className="gd-tp-back">
            <ArrowLeft className="h-4 w-4" />
            All tickets
          </Link>

          {loading ? (
            <div className="gd-tp-state">
              <LoaderCircle className="h-6 w-6 animate-spin" />
              <p>Loading ticket…</p>
            </div>
          ) : error || !ticket ? (
            <div className="gd-tp-card gd-tp-card--unlock">
              <header className="gd-tp-card-head">
                <span className="gd-tp-icon">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <h2>Unlock ticket</h2>
                  <p>{error || 'Enter the email used for this ticket.'}</p>
                </div>
              </header>
              <form onSubmit={handleUnlock} className="gd-tp-fields">
                <label className="gd-field">
                  <span className="gd-label text-ink">Ticket number</span>
                  <input
                    type="text"
                    className="gd-input"
                    value={unlock.ticketNumber}
                    onChange={(e) =>
                      setUnlock((prev) => ({
                        ...prev,
                        ticketNumber: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="GHUMDHIM-SUPPORT-2026-000001"
                  />
                </label>
                <label className="gd-field">
                  <span className="gd-label text-ink">Email</span>
                  <input
                    type="email"
                    className="gd-input"
                    value={unlock.email}
                    onChange={(e) =>
                      setUnlock((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="you@example.com"
                  />
                </label>
                <Button type="submit" disabled={busy}>
                  {busy ? (
                    <>
                      Unlocking…
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    </>
                  ) : (
                    'Open ticket'
                  )}
                </Button>
              </form>
            </div>
          ) : (
            <article className="gd-tp-thread-shell">
              <header className="gd-tp-thread-head">
                <div>
                  <p className="gd-tp-code">
                    <Ticket className="h-3.5 w-3.5" />
                    {ticket.ticketNumber}
                  </p>
                  <h1>{ticket.subject}</h1>
                  <p className="gd-tp-meta">
                    {ticket.category} · {ticket.priority} priority · opened{' '}
                    {formatDate(ticket.createdAt)}
                  </p>
                </div>
                <span className={`gd-tp-status ${statusTone(ticket.status)}`}>
                  {String(ticket.status || '').replace('_', ' ')}
                </span>
              </header>

              <div className="gd-tp-thread">
                {messages.map((r, idx) => (
                  <article
                    key={r._id || `${r.role}-${idx}`}
                    className={`gd-tp-bubble ${
                      r.role === 'admin' || r.role === 'system'
                        ? 'is-admin'
                        : 'is-user'
                    }`}
                  >
                    <header>
                      <strong>
                        {r.role === 'admin' || r.role === 'system'
                          ? r.authorName || 'GhumDhim Support'
                          : r.authorName || ticket.guestName || 'You'}
                      </strong>
                      <span>{formatDate(r.createdAt)}</span>
                    </header>
                    <p>{r.body}</p>
                    <TicketAttachmentList items={r.attachments} />
                  </article>
                ))}
              </div>

              {closed ? (
                <p className="gd-tp-closed">
                  This ticket is {ticket.status}.{' '}
                  <Link to="/tickets">Create a new ticket</Link> if you still
                  need help.
                </p>
              ) : (
                <form onSubmit={sendReply} className="gd-tp-reply">
                  <label className="gd-field">
                    <span className="gd-label text-ink">Your reply</span>
                    <textarea
                      rows={4}
                      className="gd-textarea"
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder="Add more details for the support team…"
                      maxLength={4000}
                    />
                  </label>
                  <Button type="submit" disabled={busy || reply.trim().length < 2}>
                    {busy ? (
                      <>
                        Sending…
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Send reply
                      </>
                    )}
                  </Button>
                </form>
              )}
            </article>
          )}
        </Container>
      </main>
    </div>
  )
}
