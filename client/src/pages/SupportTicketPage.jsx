import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Send, Ticket } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiFetch } from '../utils/api'
import { StatusBadge } from '../components/dashboard/DashPrimitives'
import Button from '../components/ui/Button'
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

function ticketCode(ticket) {
  return (
    ticket?.ticketNumber ||
    `GD-${String(ticket?._id || '').slice(-4).toUpperCase()}`
  )
}

const CATEGORY_LABELS = {
  general: 'General',
  account: 'Account',
  booking: 'Booking',
  payment: 'Payment',
  listing: 'Listing',
  technical: 'Technical',
  other: 'Other',
}

const PRIORITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

function labelOf(map, value) {
  const key = String(value || '').toLowerCase()
  return map[key] || (value ? String(value) : '')
}

function supportHome(role) {
  if (role === 'activity') return '/provider/support?tab=tickets'
  return `/${role || 'tourist'}/support?tab=tickets`
}

export default function SupportTicketPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { token, user } = useAuth()
  const toast = useToast()
  const [ticket, setTicket] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  const backTo = supportHome(user?.role)
  const closed = ['closed', 'resolved'].includes(String(ticket?.status || ''))

  const messages = useMemo(() => {
    if (!ticket) return []
    if (Array.isArray(ticket.replies) && ticket.replies.length) {
      return ticket.replies
    }
    return [
      {
        role: 'user',
        authorName: 'You',
        body: ticket.message,
        attachments: ticket.attachments || [],
        createdAt: ticket.createdAt,
      },
    ]
  }, [ticket])

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError('')
    const { ok, data, status } = await apiFetch(`/api/support/${id}`, { token })
    if (!ok) {
      setTicket(null)
      setError(
        data?.message ||
          (status === 404 ? 'Ticket not found' : 'Could not load this ticket')
      )
      setLoading(false)
      return
    }
    setTicket(data?.ticket || null)
    setLoading(false)
  }, [id, token])

  useEffect(() => {
    load()
  }, [load])

  const sendReply = async (e) => {
    e.preventDefault()
    if (!ticket || busy || closed) return
    const body = reply.trim()
    if (body.length < 2) {
      toast.info('Write a short reply first')
      return
    }
    setBusy(true)
    const { ok, data } = await apiFetch(`/api/support/${ticket._id}/replies`, {
      method: 'POST',
      token,
      body: { body },
    })
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not send reply')
      return
    }
    toast.success('Reply sent')
    setReply('')
    if (data?.ticket) setTicket(data.ticket)
    else load()
  }

  return (
    <div className="gd-tkpg">
      <div className="gd-tkpg-bar">
        <Link to={backTo} className="gd-tkpg-back">
          <ArrowLeft className="h-4 w-4" />
          All tickets
        </Link>
      </div>

      {loading ? (
        <section className="gd-tkpg-card gd-tkpg-state">
          <p className="gd-tkpg-muted">Opening ticket…</p>
        </section>
      ) : error ? (
        <section className="gd-tkpg-card">
          <h1>Ticket unavailable</h1>
          <p className="gd-tkpg-muted">{error}</p>
          <button
            type="button"
            className="gd-tkpg-back"
            onClick={() => navigate(backTo)}
          >
            Back to tickets
          </button>
        </section>
      ) : ticket ? (
        <section className="gd-tkpg-card">
          <header className="gd-tkpg-head">
            <div>
              <p className="gd-tkpg-code">
                <Ticket className="h-3.5 w-3.5" />
                {ticketCode(ticket)}
              </p>
              <h1>{ticket.subject}</h1>
              <p className="gd-tkpg-meta">
                <span>{labelOf(CATEGORY_LABELS, ticket.category)}</span>
                <span aria-hidden="true">·</span>
                <span>{labelOf(PRIORITY_LABELS, ticket.priority)}</span>
                <span>priority</span>
                <span aria-hidden="true">·</span>
                <span>Opened</span>
                <span>{formatDate(ticket.createdAt)}</span>
              </p>
            </div>
            <StatusBadge status={ticket.status || 'open'} />
          </header>

          <div className="gd-tkpg-thread">
            {messages.map((item, index) => (
              <article
                key={item._id || `${item.role}-${index}`}
                className={`gd-tkpg-msg ${
                  item.role === 'admin' || item.role === 'system'
                    ? 'is-admin'
                    : 'is-user'
                }`}
              >
                <header>
                  <strong>
                    {item.role === 'admin' || item.role === 'system'
                      ? item.authorName || 'Support team'
                      : item.authorName || 'You'}
                  </strong>
                  <span>{formatDate(item.createdAt)}</span>
                </header>
                <p>{item.body}</p>
                <TicketAttachmentList items={item.attachments} />
              </article>
            ))}
          </div>

          {closed ? (
            <p className="gd-tkpg-muted">
              {ticket.status === 'resolved'
                ? 'This ticket is resolved. Open a new ticket if you still need help.'
                : 'This ticket is closed. Open a new ticket if you still need help.'}
            </p>
          ) : (
            <form onSubmit={sendReply} className="gd-tkpg-reply">
              <label htmlFor="gd-tkpg-reply">Add a reply</label>
              <textarea
                id="gd-tkpg-reply"
                rows={4}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Write your reply to admin…"
              />
              <Button type="submit" disabled={busy}>
                <Send className="mr-1.5 h-4 w-4" />
                {busy ? 'Sending…' : 'Send reply'}
              </Button>
            </form>
          )}
        </section>
      ) : null}
    </div>
  )
}
