import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Ticket,
  Search,
  LoaderCircle,
  Mail,
  ShieldCheck,
  ArrowRight,
  MessageSquare,
  Bot,
  Send,
  RotateCcw,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import Button from '../components/ui/Button'
import Select from '../components/ui/Select'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../utils/api'
import { aiChatHistory } from '../utils/aiChatHistory'
import { MarkdownMessage } from '../utils/markdownMessage'
import TicketImageField from '../components/support/TicketImageField'
import { uploadTicketImages } from '../utils/uploadImage'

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

const EMPTY_CREATE = {
  name: '',
  email: '',
  subject: '',
  category: 'general',
  priority: 'medium',
  message: '',
}

export default function TicketsPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const { user, token, isAuthenticated } = useAuth()
  const [tab, setTab] = useState('chat') // 'chat' | 'create' | 'track'
  const [form, setForm] = useState({
    ...EMPTY_CREATE,
    name: user?.name || '',
    email: user?.email || '',
  })
  const [track, setTrack] = useState({ ticketNumber: '', email: user?.email || '' })
  const [errors, setErrors] = useState({})
  const [trackErrors, setTrackErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [trackLoading, setTrackLoading] = useState(false)
  const [created, setCreated] = useState(null)
  const [ticketImages, setTicketImages] = useState([])

  // Chat Support state
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatMessages, setChatMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! Welcome to GhumDhim Support. I can help answer questions about your bookings, cancellation policies, refund timelines, payments, platform navigation, or provider operations. Ask anything below, or switch tabs to open or track a formal ticket.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ])
  const chatStreamEndRef = useRef(null)

  useEffect(() => {
    if (tab === 'chat') {
      chatStreamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [tab, chatMessages, chatLoading])

  const setField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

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
          history: aiChatHistory(chatMessages),
          context: {
            role: user?.role,
            userName: user?.name,
            businessName: user?.businessName,
            page: 'tickets',
          },
        },
      })

      const replyText = ok && data?.reply
        ? data.reply
        : 'Thank you for contacting GhumDhim Support. For specific account disputes or invoice reconciliations, you can open a formal ticket in the Create Ticket tab.'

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
          text: 'Unable to reach assistant right now. You can open a formal ticket in the Create Ticket tab.',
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
        text: 'Namaste! Welcome to GhumDhim Support. Ask anything about booking policies, cancellations, refunds, payments, or travel planning.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ])
  }

  const escalateToTicket = (userQuery, assistantReply) => {
    setForm((prev) => ({
      ...prev,
      subject: (userQuery || 'Support Inquiry').slice(0, 100),
      category: 'general',
      priority: 'medium',
      message: `Inquiry:\n${userQuery || ''}\n\nAssistant guidance received:\n${assistantReply || ''}`,
    }))
    setTab('create')
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    const next = {}
    if (form.name.trim().length < 2) next.name = 'Name is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'A valid email is required'
    }
    if (form.subject.trim().length < 3) {
      next.subject = 'Subject must be at least 3 characters'
    }
    if (form.message.trim().length < 10) {
      next.message = 'Please describe the issue in at least 10 characters'
    }
    setErrors(next)
    if (Object.keys(next).length) return

    setLoading(true)
    let attachments = []
    try {
      attachments = await uploadTicketImages(
        ticketImages,
        isAuthenticated ? token : undefined
      )
    } catch (err) {
      setLoading(false)
      toast.error(err.message || 'Could not upload image')
      return
    }
    const { ok, data } = await apiFetch('/api/tickets', {
      method: 'POST',
      token: isAuthenticated ? token : undefined,
      body: {
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim(),
        category: form.category,
        priority: form.priority,
        message: form.message.trim(),
        attachments,
      },
    })
    setLoading(false)

    if (!ok) {
      if (data?.errors) setErrors(data.errors)
      toast.error(data?.message || 'Could not create ticket')
      return
    }

    const ticket = data?.ticket
    setCreated(ticket || null)
    setForm({
      ...EMPTY_CREATE,
      name: user?.name || form.name,
      email: user?.email || form.email,
    })
    setTicketImages([])
    toast.success(
      ticket?.ticketNumber
        ? `Ticket ${ticket.ticketNumber}${
            ticket.subject ? ` · ${ticket.subject}` : ''
          } created — check your email`
        : 'Ticket created — check your email'
    )

    if (ticket?.ticketNumber && ticket?.accessToken) {
      navigate(
        `/tickets/${ticket.ticketNumber}?key=${encodeURIComponent(ticket.accessToken)}`
      )
    }
  }

  const handleTrack = async (e) => {
    e.preventDefault()
    const next = {}
    if (!track.ticketNumber.trim()) next.ticketNumber = 'Ticket number is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(track.email.trim())) {
      next.email = 'A valid email is required'
    }
    setTrackErrors(next)
    if (Object.keys(next).length) return

    setTrackLoading(true)
    const { ok, data } = await apiFetch('/api/tickets/track', {
      method: 'POST',
      body: {
        ticketNumber: track.ticketNumber.trim(),
        email: track.email.trim(),
      },
    })
    setTrackLoading(false)

    if (!ok) {
      if (data?.errors) setTrackErrors(data.errors)
      toast.error(data?.message || 'Could not find ticket')
      return
    }

    const ticket = data?.ticket
    if (ticket?.ticketNumber && ticket?.accessToken) {
      navigate(
        `/tickets/${ticket.ticketNumber}?key=${encodeURIComponent(ticket.accessToken)}`
      )
      return
    }
    toast.error('Could not open ticket')
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="gd-tp">
        <section className="gd-tp-hero">
          <Container wide>
            <p className="gd-tp-kicker">Support desk & portal</p>
            <h1 className="gd-tp-title">Help & Support</h1>
            <p className="gd-tp-lead">
              Chat instantly with 24/7 AI support or open a formal tracked ticket with any email.
            </p>
          </Container>
        </section>

        <section className="gd-tp-body">
          <Container wide>
            <div className="gd-tp-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'chat'}
                className={`gd-tp-tab ${tab === 'chat' ? 'is-on' : ''}`}
                onClick={() => setTab('chat')}
              >
                <MessageSquare className="h-4 w-4" />
                Chat Support
                <span className="ml-1 rounded bg-emerald-800/20 px-1 py-0.2 text-[10px] font-bold text-emerald-800">24/7 Live</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'create'}
                className={`gd-tp-tab ${tab === 'create' ? 'is-on' : ''}`}
                onClick={() => setTab('create')}
              >
                <Ticket className="h-4 w-4" />
                Create ticket
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'track'}
                className={`gd-tp-tab ${tab === 'track' ? 'is-on' : ''}`}
                onClick={() => setTab('track')}
              >
                <Search className="h-4 w-4" />
                Track ticket
              </button>
            </div>

            {/* TAB 1: INSTANT CHAT SUPPORT (Exact same gd-tp-grid width & card height as Support Tickets) */}
            {tab === 'chat' ? (
              <div className="gd-tp-grid">
                <div className="gd-tp-card flex flex-col justify-between" style={{ minHeight: '600px' }}>
                  <header className="gd-tp-card-head">
                    <span className="gd-tp-icon">
                      <MessageSquare className="h-4 w-4" />
                    </span>
                    <div className="flex-1 flex items-center justify-between">
                      <div>
                        <h2>Instant Chat Support</h2>
                        <p>24/7 assistance for bookings, cancellations, payments, and platform usage</p>
                      </div>
                      <span className="gd-support-chat-status">
                        <i />
                        Online & Ready
                      </span>
                    </div>
                  </header>

                  <div className="flex-1 overflow-y-auto space-y-3 p-3 bg-surface border border-line rounded-gd-lg" style={{ minHeight: '410px', maxHeight: '440px' }} role="log" aria-live="polite">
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
                          <p className="text-xs text-muted font-semibold animate-pulse">
                            Analyzing support inquiry and preparing answer…
                          </p>
                        </div>
                      </div>
                    ) : null}

                    <div ref={chatStreamEndRef} />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      sendChat()
                    }}
                    className="flex gap-2 mt-3 pt-3 border-t border-line"
                  >
                    <button
                      type="button"
                      className="p-2.5 border border-line rounded hover:bg-surface text-muted"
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
                      className="flex-1 px-3.5 py-2 text-[13px] border border-line rounded outline-none focus:border-emerald-700"
                      disabled={chatLoading}
                    />
                    <button
                      type="submit"
                      disabled={chatLoading || !chatInput.trim()}
                      className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white text-[13px] font-bold rounded flex items-center gap-1.5"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </form>
                </div>

                <aside className="gd-tp-aside">
                  <div className="gd-tp-aside-block">
                    <MessageSquare className="h-5 w-5 text-emerald-700" />
                    <h3>Instant 24/7 Help</h3>
                    <p>
                      Ask questions about cancellations, refunds, Khalti payments, or itineraries and receive immediate answers.
                    </p>
                  </div>
                  <div className="gd-tp-aside-block">
                    <Ticket className="h-5 w-5 text-emerald-700" />
                    <h3>Need formal review?</h3>
                    <p>
                      Switch to <strong>Create ticket</strong> anytime if your issue requires administrative account changes.
                    </p>
                  </div>
                  {isAuthenticated && user?.role && user.role !== 'admin' ? (
                    <Link
                      to={
                        user.role === 'activity'
                          ? '/provider/support'
                          : `/${user.role}/support`
                      }
                      className="gd-tp-aside-link"
                    >
                      Account support desk
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : null}
                </aside>
              </div>
            ) : null}

            {/* TAB 2: CREATE TICKET */}
            {tab === 'create' ? (
              <div className="gd-tp-grid">
                <form
                  onSubmit={handleCreate}
                  noValidate
                  className="gd-tp-card"
                  style={{ minHeight: '600px' }}
                >
                  <header className="gd-tp-card-head">
                    <span className="gd-tp-icon">
                      <Ticket className="h-4 w-4" />
                    </span>
                    <div>
                      <h2>New ticket</h2>
                      <p>We email you a private link with your ticket number.</p>
                    </div>
                  </header>

                  <div className="gd-tp-fields">
                    <label className="gd-field">
                      <span className="gd-label text-ink">Your name</span>
                      <input
                        type="text"
                        value={form.name}
                        onChange={setField('name')}
                        className={`gd-input ${errors.name ? 'border-red-400' : ''}`}
                        placeholder="Full name"
                        maxLength={80}
                      />
                      {errors.name ? (
                        <p className="text-[11px] font-medium text-red-500">
                          {errors.name}
                        </p>
                      ) : null}
                    </label>

                    <label className="gd-field">
                      <span className="gd-label text-ink">Email</span>
                      <input
                        type="email"
                        value={form.email}
                        onChange={setField('email')}
                        className={`gd-input ${errors.email ? 'border-red-400' : ''}`}
                        placeholder="you@example.com"
                      />
                      {errors.email ? (
                        <p className="text-[11px] font-medium text-red-500">
                          {errors.email}
                        </p>
                      ) : null}
                    </label>

                    <label className="gd-field">
                      <span className="gd-label text-ink">Subject</span>
                      <input
                        type="text"
                        value={form.subject}
                        onChange={setField('subject')}
                        className={`gd-input ${errors.subject ? 'border-red-400' : ''}`}
                        placeholder="Short summary of your issue"
                        maxLength={160}
                      />
                      {errors.subject ? (
                        <p className="text-[11px] font-medium text-red-500">
                          {errors.subject}
                        </p>
                      ) : null}
                    </label>

                    <div className="grid gap-gd-4 sm:grid-cols-2">
                      <label className="gd-field">
                        <span className="gd-label text-ink">Category</span>
                        <Select
                          value={form.category}
                          onChange={setField('category')}
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </Select>
                      </label>
                      <label className="gd-field">
                        <span className="gd-label text-ink">Priority</span>
                        <Select
                          value={form.priority}
                          onChange={setField('priority')}
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p.value} value={p.value}>
                              {p.label}
                            </option>
                          ))}
                        </Select>
                      </label>
                    </div>

                    <label className="gd-field">
                      <span className="gd-label text-ink">Message</span>
                      <textarea
                        rows={6}
                        value={form.message}
                        onChange={setField('message')}
                        className={`gd-input gd-textarea ${errors.message ? 'border-red-400' : ''}`}
                        placeholder="Explain what you need help with. Include booking IDs, dates, or details if relevant."
                        maxLength={4000}
                      />
                      {errors.message ? (
                        <p className="text-[11px] font-medium text-red-500">
                          {errors.message}
                        </p>
                      ) : null}
                    </label>
                    <TicketImageField
                      files={ticketImages}
                      onChange={setTicketImages}
                      disabled={loading}
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="min-w-[180px]"
                  >
                    {loading ? (
                      <>
                        Opening ticket…
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                      </>
                    ) : (
                      <>
                        Open ticket
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>

                  {created?.ticketNumber ? (
                    <p className="gd-tp-created">
                      Opened <strong>{created.ticketNumber}</strong>. Check{' '}
                      {created.guestEmail || 'your email'} for the tracking link.
                    </p>
                  ) : null}
                </form>

                <aside className="gd-tp-aside">
                  <div className="gd-tp-aside-block">
                    <Mail className="h-5 w-5" />
                    <h3>Email confirmation</h3>
                    <p>
                      After you submit, we send ticket number and a private URL
                      so you can open replies anytime.
                    </p>
                  </div>
                  <div className="gd-tp-aside-block">
                    <Search className="h-5 w-5" />
                    <h3>Lost the link?</h3>
                    <p>
                      Use <strong>Track ticket</strong> with your ticket number
                      (e.g. GHUMDHIM-SUPPORT-2026-000001) and the same email you used to create it.
                    </p>
                  </div>
                  {isAuthenticated && user?.role && user.role !== 'admin' ? (
                    <Link
                      to={
                        user.role === 'activity'
                          ? '/provider/support'
                          : `/${user.role}/support`
                      }
                      className="gd-tp-aside-link"
                    >
                      Account support desk
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  ) : null}
                </aside>
              </div>
            ) : null}

            {/* TAB 3: TRACK TICKET */}
            {tab === 'track' ? (
              <form onSubmit={handleTrack} noValidate className="gd-tp-card gd-tp-card--track" style={{ minHeight: '380px' }}>
                <header className="gd-tp-card-head">
                  <span className="gd-tp-icon">
                    <Search className="h-4 w-4" />
                  </span>
                  <div>
                    <h2>Track an existing ticket</h2>
                    <p>Enter the ticket number and the email used when it was opened.</p>
                  </div>
                </header>

                <div className="gd-tp-fields">
                  <label className="gd-field">
                    <span className="gd-label text-ink">Ticket number</span>
                    <input
                      type="text"
                      value={track.ticketNumber}
                      onChange={(e) => {
                        setTrack((prev) => ({
                          ...prev,
                          ticketNumber: e.target.value.toUpperCase(),
                        }))
                        setTrackErrors((prev) => ({
                          ...prev,
                          ticketNumber: undefined,
                        }))
                      }}
                      className={`gd-input ${trackErrors.ticketNumber ? 'border-red-400' : ''}`}
                      placeholder="GHUMDHIM-SUPPORT-2026-000001"
                    />
                    {trackErrors.ticketNumber ? (
                      <p className="text-[11px] font-medium text-red-500">
                        {trackErrors.ticketNumber}
                      </p>
                    ) : null}
                  </label>

                  <label className="gd-field">
                    <span className="gd-label text-ink">Email</span>
                    <input
                      type="email"
                      value={track.email}
                      onChange={(e) => {
                        setTrack((prev) => ({ ...prev, email: e.target.value }))
                        setTrackErrors((prev) => ({ ...prev, email: undefined }))
                      }}
                      className={`gd-input ${trackErrors.email ? 'border-red-400' : ''}`}
                      placeholder="you@example.com"
                    />
                    {trackErrors.email ? (
                      <p className="text-[11px] font-medium text-red-500">
                        {trackErrors.email}
                      </p>
                    ) : null}
                  </label>
                </div>

                <Button type="submit" disabled={trackLoading} className="min-w-[180px]">
                  {trackLoading ? (
                    <>
                      Looking up…
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    </>
                  ) : (
                    <>
                      Open ticket
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            ) : null}
          </Container>
        </section>
      </main>
    </div>
  )
}
