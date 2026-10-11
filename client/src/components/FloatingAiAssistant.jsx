import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../utils/api'
import { MarkdownMessage } from '../utils/markdownMessage'
import chatbotIcon from '../assets/chatbot.png'

function ChatBubble({ role, text }) {
  return (
    <div className={`flex gap-2 ${role === 'user' ? 'justify-end' : ''}`}>
      {role === 'assistant' ? (
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
          <img src={chatbotIcon} alt="" className="h-4 w-4 object-contain" />
        </span>
      ) : null}
      <div
        className={`max-w-[85%] rounded-gd-xl px-3.5 py-2.5 gd-body-sm ${
          role === 'user' ? 'bg-brand text-white' : 'bg-surface text-ink'
        }`}
      >
        {role === 'assistant' ? (
          <MarkdownMessage text={text} />
        ) : (
          text
        )}
      </div>
    </div>
  )
}

export default function FloatingAiAssistant({ context = {} }) {
  const { isAuthenticated, user, token } = useAuth()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [showHi, setShowHi] = useState(false)
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! Ask me anything about Nepal travel, bookings, cancellation policies, refunds, or platform help.',
    },
  ])

  const bottomRef = useRef(null)
  const hiTimerRef = useRef(null)
  const hiTimeoutRef = useRef(null)

  const canUse = isAuthenticated && Boolean(token)
  const aiHref = useMemo(() => {
    if (user?.role === 'tourist') return '/tourist/ai'
    if (user?.role === 'hotel') return '/hotel/ai'
    if (user?.role === 'guide') return '/guide/ai'
    if (user?.role === 'activity') return '/provider/ai'
    return '/contact'
  }, [user?.role])

  if (user?.role === 'admin') return null

  // When widget is closed, show a gentle "Hi" pop-up every 10 seconds.
  // Once user clicks to open, stop the auto "Hi".
  useEffect(() => {
    if (open) {
      setShowHi(false)
      if (hiTimerRef.current) clearInterval(hiTimerRef.current)
      if (hiTimeoutRef.current) clearTimeout(hiTimeoutRef.current)
      hiTimerRef.current = null
      hiTimeoutRef.current = null
      return
    }

    // Only show Hi for logged-in tourists (otherwise it becomes noise).
    if (!canUse) {
      setShowHi(false)
      return
    }

    hiTimerRef.current = setInterval(() => {
      setShowHi(true)
      if (hiTimeoutRef.current) clearTimeout(hiTimeoutRef.current)
      hiTimeoutRef.current = setTimeout(() => setShowHi(false), 2500)
    }, 10000)

    return () => {
      if (hiTimerRef.current) clearInterval(hiTimerRef.current)
      if (hiTimeoutRef.current) clearTimeout(hiTimeoutRef.current)
      hiTimerRef.current = null
      hiTimeoutRef.current = null
    }
  }, [open, canUse])

  useEffect(() => {
    if (!open) return
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [open, messages])

  const send = async (e) => {
    e?.preventDefault?.()
    const text = input.trim()
    if (!text || loading) return
    setInput('')

    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: 'user', text },
    ])
    setLoading(true)

    const { ok, data } = await apiFetch('/api/ai/chat', {
      method: 'POST',
      token,
      body: { message: text, context },
    })

    const reply =
      ok
        ? data?.reply || data?.message || data?.text || 'Done.'
        : data?.message || 'Assistant failed. Please try again.'

    setMessages((prev) => [
      ...prev,
      { id: Date.now() + 1, role: 'assistant', text: reply },
    ])
    setLoading(false)
  }

  return (
    <>
      <div className="fixed bottom-5 right-5 z-50">
        {showHi ? (
          <div className="mb-2 inline-flex items-center gap-2 rounded-gd-lg border border-line bg-white px-3 py-2 shadow-gd-card animate-pulse">
            <span className="gd-caption font-semibold text-ink">Hi! Need help?</span>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI Assistant"
          className="flex h-14 w-14 items-center justify-center rounded-full border border-line bg-white shadow-gd-card transition hover:border-brand hover:shadow-lg animate-bounce"
          title="AI Assistant"
        >
          <img src={chatbotIcon} alt="" className="h-full w-full object-cover" />
        </button>
      </div>

      {open ? (
        <div className="fixed bottom-20 right-5 z-50 w-[360px] max-w-[calc(100vw-40px)] h-[420px] overflow-hidden rounded-gd-xl border border-line bg-white shadow-gd-card flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 shrink-0">
            <div className="flex items-center gap-2">
              <img
                src={chatbotIcon}
                alt=""
                className="h-7 w-7 object-cover"
              />
              <div>
                <div className="gd-body-sm font-semibold text-ink">
                  AI Assistant
                </div>
                <div className="gd-caption text-muted">Free travel help</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1.5 text-muted transition hover:bg-surface hover:text-ink"
              aria-label="Close AI assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!canUse ? (
            <div className="p-4">
              <p className="gd-body-sm text-ink">
                Please log in to use the AI assistant and live support.
              </p>
              <div className="mt-3 flex gap-2">
                <Link
                  to="/login"
                  className="rounded-gd-lg border border-line bg-white px-3 py-2 text-[13px] font-semibold text-ink hover:border-brand hover:text-brand"
                >
                  Login
                </Link>
                <Link
                  to={aiHref}
                  className="rounded-gd-lg bg-brand px-3 py-2 text-[13px] font-semibold text-white hover:opacity-95"
                  onClick={() => setOpen(false)}
                >
                  Open full page
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m) => (
                  <ChatBubble key={m.id} role={m.role} text={m.text} />
                ))}
                <div ref={bottomRef} />
              </div>
              <form
                onSubmit={send}
                className="border-t border-line px-3 py-3 flex gap-2 shrink-0 bg-white"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about your trip…"
                  className="h-11 flex-1 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-gd-lg bg-brand px-3.5 text-[13px] font-semibold text-white disabled:opacity-60"
                >
                  {loading ? '…' : 'Send'}
                </button>
              </form>
            </>
          )}
        </div>
      ) : null}
    </>
  )
}

