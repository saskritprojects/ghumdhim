import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  LifeBuoy,
  RefreshCw,
  Plus,
  MessageSquare,
  ArrowLeft,
  Send,
  Ticket,
  Bot,
  RotateCcw,
  Sparkles,
  HelpCircle,
  CheckCircle2,
  Clock,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import {
  PageHeader,
  EmptyState,
  Panel,
  StatusBadge,
} from '../../components/dashboard/DashPrimitives'
import Button from '../../components/ui/Button'
import Select from '../../components/ui/Select'
import { MarkdownMessage } from '../../utils/markdownMessage'

const CATEGORIES = [
  { value: 'general', label: 'General' },
  { value: 'account', label: 'Account' },
  { value: 'booking', label: 'Booking' },
  { value: 'payment', label: 'Payment' },
  { value: 'listing', label: 'Listing' },
  { value: 'technical', label: 'Technical' },
  { value: 'other', label: 'Other' },
]

const PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]


const EMPTY_FORM = {
  subject: '',
  category: 'general',
  priority: 'medium',
  message: '',
}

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

function ticketCode(t) {
  return t?.ticketNumber || `GD-${String(t?._id || '').slice(-4).toUpperCase()}`
}

export default function SupportPage() {
  const { token, user } = useAuth()
  const toast = useToast()

  // Main navigation tab: 'chat' | 'tickets'
  const [activeTab, setActiveTab] = useState('chat')

  // Chat Support state
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatMessages, setChatMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! Welcome to GhumDhim Support. I can help answer questions about your bookings, cancellation policies, refund timelines, payments, platform navigation, or provider operations. Ask anything below, or switch to Support Tickets to open a formal ticket with our team.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ])
  const chatStreamEndRef = useRef(null)

  // Tickets Helpdesk state
  const [loading, setLoading] = useState(false)
  const [listLoading, setListLoading] = useState(true)
  const [tickets, setTickets] = useState([])
  const [errors, setErrors] = useState({})
  const [form, setForm] = useState(EMPTY_FORM)
  const [filter, setFilter] = useState('all')
  const [view, setView] = useState('list') // list | create | detail
  const [activeId, setActiveId] = useState(null)
  const [reply, setReply] = useState('')
  const [replyBusy, setReplyBusy] = useState(false)

  const loadTickets = useCallback(async () => {
    setListLoading(true)
    const { ok, data } = await apiFetch('/api/support/mine', { token })
    setTickets(ok ? data?.items || [] : [])
    setListLoading(false)
  }, [token])

  useEffect(() => {
    loadTickets()
  }, [loadTickets])

  useEffect(() => {
    if (activeTab === 'chat') {
      chatStreamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [activeTab, chatMessages, chatLoading])

  const active = useMemo(
    () => tickets.find((t) => String(t._id) === String(activeId)) || null,
    [tickets, activeId]
  )

  const filtered = useMemo(() => {
    if (filter === 'all') return tickets
    if (filter === 'open') {
      return tickets.filter((t) => ['open', 'in_progress'].includes(t.status))
    }
    return tickets.filter((t) => t.status === filter)
  }, [tickets, filter])

  const setField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  // Send message in Chat Support
  const sendChat = async (textToSend) => {
    const text = (typeof textToSend === 'string' ? textToSend : chatInput).trim()
    if (!text || chatLoading) return
    setChatInput('')

    const userMsg = {
      id: Date.now(),
      role: 'user',
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
    setChatMessages((prev) => [...prev, userMsg])
    setChatLoading(true)

    try {
      const { ok, data } = await apiFetch('/api/ai/chat', {
        method: 'POST',
        token,
        body: {
          message: text,
          context: {
            role: user?.role,
            userName: user?.name,
            businessName: user?.businessName,
            page: 'support',
          },
        },
      })

      const replyText = ok && data?.reply
        ? data.reply
        : 'Thank you for reaching out. For specialized review by our administration team, please switch to the Support Tickets tab to open a formal helpdesk ticket.'

      setChatMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: replyText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          userQuery: text,
        },
      ])
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: 'Unable to reach the assistant right now. You can open a formal ticket under the Support Tickets tab.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          userQuery: text,
        },
      ])
    } finally {
      setChatLoading(false)
    }
  }

  const resetChat = () => {
    setChatMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: 'Namaste! Welcome to GhumDhim Support. Ask anything about bookings, cancellation policies, refund timelines, payments, or platform navigation.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ])
  }

  const escalateToTicket = (userQuery, assistantReply) => {
    setForm({
      subject: (userQuery || 'Support Question').slice(0, 100),
      category: 'general',
      priority: 'medium',
      message: `Inquiry:\n${userQuery || ''}\n\nAssistant guidance received:\n${assistantReply || ''}`,
    })
    setActiveTab('tickets')
    setView('create')
    setActiveId(null)
  }

  const openTicket = async (id) => {
    setActiveId(id)
    setView('detail')
    setReply('')
    const { ok, data } = await apiFetch(`/api/support/${id}`, { token })
    if (ok && data?.ticket) {
      setTickets((prev) =>
        prev.map((t) => (String(t._id) === String(id) ? { ...t, ...data.ticket } : t))
      )
    }
  }

  const submitTicket = async (e) => {
    e.preventDefault()
    if (loading) return

    const next = {}
    if (form.subject.trim().length < 3) {
      next.subject = 'Subject must be at least 3 characters'
    }
    if (form.message.trim().length < 10) {
      next.message = 'Please describe the issue in at least 10 characters'
    }
    setErrors(next)
    if (Object.keys(next).length) return

    setLoading(true)
    const { ok, data, status } = await apiFetch('/api/support', {
      method: 'POST',
      token,
      body: {
        subject: form.subject.trim(),
        category: form.category,
        priority: form.priority,
        message: form.message.trim(),
      },
    })
    setLoading(false)

    if (!ok) {
      if (data?.errors) setErrors(data.errors)
      toast.error(
        data?.message ||
          (status === 404 ? 'Support API is not available yet' : 'Could not submit ticket')
      )
      return
    }

    toast.success(
      data?.ticket?.ticketNumber
        ? `Ticket ${data.ticket.ticketNumber} opened`
        : data?.message || 'Support ticket submitted'
    )
    setForm(EMPTY_FORM)
    setErrors({})
    await loadTickets()
    if (data?.ticket?._id) openTicket(data.ticket._id)
    else setView('list')
  }

  const sendReply = async (e) => {
    e.preventDefault()
    if (!active || replyBusy) return
    const body = reply.trim()
    if (body.length < 2) {
      toast.info('Write a short reply first')
      return
    }
    setReplyBusy(true)
    const { ok, data } = await apiFetch(`/api/support/${active._id}/replies`, {
      method: 'POST',
      token,
      body: { body },
    })
    setReplyBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not send reply')
      return
    }
    toast.success('Reply sent')
    setReply('')
    if (data?.ticket) {
      setTickets((prev) =>
        prev.map((t) => (String(t._id) === String(active._id) ? data.ticket : t))
      )
    } else {
      loadTickets()
    }
  }

  const canReply = active && !['closed', 'resolved'].includes(String(active.status || ''))

  return (
    <div className="gd-support-desk">
      <PageHeader
        title="Help & Support Desk"
        subtitle="Instant Live Chat Support and formal Helpdesk Ticket tracking"
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                if (activeTab === 'chat') resetChat()
                else loadTickets()
              }}
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Refresh
            </Button>
            {activeTab === 'tickets' && view !== 'create' ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setView('create')
                  setActiveId(null)
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New ticket
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Top Navigation Tabs: Chat Support vs Support Tickets */}
      <nav className="gd-support-nav-bar" aria-label="Support Desk Tabs">
        <div className="gd-support-nav-tabs">
          <button
            type="button"
            className={`gd-support-tab-btn ${activeTab === 'chat' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare className="h-3.5 w-3.5 inline mr-1" />
            Chat Support
            <span className="gd-support-tab-badge">24/7 Live</span>
          </button>
          <button
            type="button"
            className={`gd-support-tab-btn ${activeTab === 'tickets' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('tickets')}
          >
            <Ticket className="h-3.5 w-3.5 inline mr-1" />
            Support Tickets
            {tickets.length > 0 ? (
              <span className="gd-support-tab-badge">{tickets.length}</span>
            ) : null}
          </button>
        </div>

        {activeTab === 'chat' ? (
          <button
            type="button"
            className="gd-support-tab-btn text-xs text-slate-600 hover:text-emerald-700"
            onClick={() => {
              setActiveTab('tickets')
              setView('create')
              setActiveId(null)
            }}
          >
            <Plus className="h-3.5 w-3.5 inline mr-1" />
            Open formal ticket
          </button>
        ) : (
          <button
            type="button"
            className="gd-support-tab-btn text-xs text-slate-600 hover:text-emerald-700"
            onClick={() => setActiveTab('chat')}
          >
            <Bot className="h-3.5 w-3.5 inline mr-1" />
            Instant chat help
          </button>
        )}
      </nav>

      {/* =====================================================================
          TAB 1: INSTANT CHAT SUPPORT
          ===================================================================== */}
      {activeTab === 'chat' ? (
        <section className="gd-support-chat-panel">
          {/* Header Mast */}
          <header className="gd-support-chat-mast">
            <div className="gd-support-chat-mast-info">
              <h3>Instant Chat Support</h3>
              <p>24/7 AI-powered assistance for bookings, cancellations, payments, and platform usage</p>
            </div>
            <span className="gd-support-chat-status">
              <i />
              Online & Ready
            </span>
          </header>


          {/* Message Stream */}
          <div className="gd-support-stream" role="log" aria-live="polite">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`gd-support-msg ${msg.role === 'user' ? 'is-user' : 'is-assistant'}`}
              >
                <div
                  className={`gd-support-avatar ${
                    msg.role === 'user' ? 'is-user' : 'is-assistant'
                  }`}
                >
                  {msg.role === 'user' ? (
                    (user?.name || 'U').charAt(0).toUpperCase()
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>
                <div className="gd-support-bubble">
                  <div className="gd-support-bubble-head">
                    <span>{msg.role === 'user' ? (user?.name || 'You') : 'GhumDhim Support Desk'}</span>
                    <span>{msg.time}</span>
                  </div>
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <MarkdownMessage text={msg.text} />
                  )}

                  {msg.role === 'assistant' && msg.id !== 'welcome' ? (
                    <div className="gd-support-escalate-wrap">
                      <button
                        type="button"
                        className="gd-support-escalate-btn"
                        onClick={() => escalateToTicket(msg.userQuery, msg.text)}
                        title="Convert this conversation into a formal support ticket"
                      >
                        <Ticket className="h-3 w-3 inline" />
                        Create Support Ticket from this inquiry
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {chatLoading ? (
              <div className="gd-support-msg is-assistant">
                <div className="gd-support-avatar is-assistant">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="gd-support-bubble">
                  <div className="gd-support-bubble-head">
                    <span>GhumDhim Support Desk</span>
                  </div>
                  <p className="text-xs text-slate-500 font-semibold animate-pulse">
                    Analyzing support inquiry and preparing answer…
                  </p>
                </div>
              </div>
            ) : null}

            <div ref={chatStreamEndRef} />
          </div>

          {/* Chat Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              sendChat()
            }}
            className="gd-support-input-bar"
          >
            <button
              type="button"
              className="gd-support-reset-btn"
              onClick={resetChat}
              title="Reset conversation"
              aria-label="Reset conversation"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask a question about your booking, payment, policy, or travel…"
              className="gd-support-input"
              disabled={chatLoading}
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="gd-support-send-btn"
            >
              <Send className="h-3.5 w-3.5 inline mr-1" />
              Send
            </button>
          </form>
        </section>
      ) : null}

      {/* =====================================================================
          TAB 2: SUPPORT TICKETS HELPDESK
          ===================================================================== */}
      {activeTab === 'tickets' ? (
        <div className="gd-tk">
          {/* Quick Support Banner */}
          <aside className="gd-support-tickets-banner">
            <p>
              Looking for an instant answer? Chat Support is online 24/7 with zero waiting time.
            </p>
            <button type="button" onClick={() => setActiveTab('chat')}>
              <MessageSquare className="h-3 w-3 inline" />
              Launch Chat Support
            </button>
          </aside>

          {view === 'create' ? (
            <Panel className="gd-tk-panel">
              <button
                type="button"
                className="gd-tk-back"
                onClick={() => setView('list')}
              >
                <ArrowLeft className="h-4 w-4" />
                Back to tickets
              </button>
              <div className="mt-3 flex items-center gap-2">
                <span className="gd-tk-icon">
                  <LifeBuoy className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="gd-h4 text-ink">Open a ticket</h2>
                  <p className="gd-caption text-muted">
                    Our admin team will reply in this ticket thread.
                  </p>
                </div>
              </div>
              <form onSubmit={submitTicket} className="mt-gd-4 space-y-gd-4" noValidate>
                <label className="flex flex-col gap-1.5">
                  <span className="gd-label text-ink">Subject</span>
                  <input
                    value={form.subject}
                    onChange={setField('subject')}
                    maxLength={160}
                    placeholder="Short summary of the issue"
                    className={`gd-tk-input ${errors.subject ? 'is-error' : ''}`}
                  />
                  {errors.subject ? (
                    <span className="gd-caption text-red-600">{errors.subject}</span>
                  ) : null}
                </label>
                <div className="grid gap-gd-4 sm:grid-cols-2">
                  <div>
                    <p className="gd-label mb-1.5 text-ink">Category</p>
                    <Select value={form.category} onChange={setField('category')}>
                      {CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <p className="gd-label mb-1.5 text-ink">Priority</p>
                    <Select value={form.priority} onChange={setField('priority')}>
                      {PRIORITIES.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
                <label className="flex flex-col gap-1.5">
                  <span className="gd-label text-ink">Message</span>
                  <textarea
                    rows={6}
                    value={form.message}
                    onChange={setField('message')}
                    maxLength={4000}
                    placeholder="Describe what happened. Include booking IDs if relevant."
                    className={`gd-tk-input gd-tk-textarea ${errors.message ? 'is-error' : ''}`}
                  />
                  {errors.message ? (
                    <span className="gd-caption text-red-600">{errors.message}</span>
                  ) : null}
                </label>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Submitting…' : 'Submit ticket'}
                </Button>
              </form>
            </Panel>
          ) : null}

          {view === 'list' ? (
            <div className="gd-tk-desk">
              <div className="gd-tk-filters">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'open', label: 'Open' },
                  { id: 'resolved', label: 'Resolved' },
                  { id: 'closed', label: 'Closed' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`gd-tk-chip ${filter === f.id ? 'is-on' : ''}`}
                    onClick={() => setFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {listLoading ? (
                <p className="gd-body-sm text-muted">Loading tickets…</p>
              ) : filtered.length === 0 ? (
                <EmptyState
                  title="No tickets yet"
                  message="Open a ticket to contact admin. Replies stay in your ticket thread."
                />
              ) : (
                <ul className="gd-tk-list">
                  {filtered.map((t) => (
                    <li key={t._id || t.id}>
                      <button
                        type="button"
                        className="gd-tk-row"
                        onClick={() => openTicket(t._id)}
                      >
                        <span className="gd-tk-code">
                          <Ticket className="h-3.5 w-3.5" />
                          {ticketCode(t)}
                        </span>
                        <span className="gd-tk-row-main">
                          <strong>{t.subject}</strong>
                          <em>
                            {t.category}
                            {t.priority ? ` · ${t.priority}` : ''}
                            {' · '}
                            {formatDate(t.lastActivityAt || t.createdAt)}
                          </em>
                        </span>
                        <StatusBadge status={t.status || 'open'} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {view === 'detail' && active ? (
            <div className="gd-tk-thread-wrap">
              <button
                type="button"
                className="gd-tk-back"
                onClick={() => {
                  setView('list')
                  setActiveId(null)
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                All tickets
              </button>

              <Panel className="gd-tk-panel mt-3">
                <div className="gd-tk-thread-head">
                  <div>
                    <p className="gd-tk-code">
                      <Ticket className="h-3.5 w-3.5" />
                      {ticketCode(active)}
                    </p>
                    <h2 className="gd-h4 mt-1 text-ink">{active.subject}</h2>
                    <p className="gd-caption mt-1 capitalize text-muted">
                      {active.category} · {active.priority} priority · opened{' '}
                      {formatDate(active.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={active.status || 'open'} />
                </div>

                <div className="gd-tk-thread">
                  {(active.replies?.length
                    ? active.replies
                    : [
                        {
                          role: 'user',
                          authorName: 'You',
                          body: active.message,
                          createdAt: active.createdAt,
                        },
                      ]
                  ).map((r, idx) => (
                    <article
                      key={r._id || `${r.role}-${idx}`}
                      className={`gd-tk-bubble ${r.role === 'admin' ? 'is-admin' : 'is-user'}`}
                    >
                      <header>
                        <strong>
                          {r.role === 'admin'
                            ? r.authorName || 'Support team'
                            : r.authorName || 'You'}
                        </strong>
                        <span>{formatDate(r.createdAt)}</span>
                      </header>
                      <p>{r.body}</p>
                    </article>
                  ))}
                </div>

                {canReply ? (
                  <form onSubmit={sendReply} className="gd-tk-reply">
                    <label className="gd-label text-ink" htmlFor="tk-reply">
                      <MessageSquare className="mr-1 inline h-3.5 w-3.5" />
                      Add a reply
                    </label>
                    <textarea
                      id="tk-reply"
                      rows={3}
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder="Write your reply to admin…"
                      className="gd-tk-input gd-tk-textarea"
                    />
                    <Button type="submit" disabled={replyBusy}>
                      <Send className="mr-1.5 h-4 w-4" />
                      {replyBusy ? 'Sending…' : 'Send reply'}
                    </Button>
                  </form>
                ) : (
                  <p className="gd-caption mt-4 text-muted">
                    This ticket is {active.status}. Open a new ticket if you still need help.
                  </p>
                )}
              </Panel>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
