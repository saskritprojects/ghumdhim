import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Copy,
  Compass,
  RotateCcw,
  Send,
  Sparkles,
  Wallet,
  CalendarDays,
  Mountain,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { aiChatHistory } from '../../utils/aiChatHistory'
import { MarkdownMessage } from '../../utils/markdownMessage'
import chatbotIcon from '../../assets/chatbot.png'

const STORAGE_KEY = 'gd.ai.thread.v1'

const WELCOME = {
  id: 'welcome',
  role: 'assistant',
  text: 'Namaste! I am your GhumDhim travel assistant. Ask me about destinations, the best month to go, budgets, treks, hotels or guides — and I will help you shape an itinerary.',
  sources: [],
  at: null,
}

const QUICK_PROMPTS = [
  {
    icon: Wallet,
    label: 'Budget for 10 days',
    prompt: 'What budget should I plan for 10 days in Nepal?',
  },
  {
    icon: Mountain,
    label: 'Best trek for beginners',
    prompt: 'Which trek is best for a beginner with about a week to spare?',
  },
  {
    icon: CalendarDays,
    label: 'When to visit',
    prompt: 'What is the best month to visit Nepal for clear mountain views?',
  },
  {
    icon: Compass,
    label: 'Two week itinerary',
    prompt: 'Plan a two week itinerary covering culture, mountains and wildlife.',
  },
]

function timeLabel(at) {
  if (!at) return ''
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function loadThread() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return [WELCOME]
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || !parsed.length) return [WELCOME]
    return parsed
  } catch {
    return [WELCOME]
  }
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="gd-ai-copy"
      aria-label={copied ? 'Copied' : 'Copy reply'}
      title={copied ? 'Copied' : 'Copy reply'}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  )
}

export default function AiAssistantPage() {
  const { token, user } = useAuth()
  const [messages, setMessages] = useState(loadThread)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  const context = useMemo(
    () => ({
      interests: Array.isArray(user?.interests) ? user.interests : [],
      travelStyle: user?.travelStyle || '',
    }),
    [user?.interests, user?.travelStyle]
  )

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)))
    } catch {
      /* storage full or unavailable — thread stays in memory only */
    }
  }, [messages])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, loading])

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`
  }, [input])

  const ask = useCallback(
    async (raw) => {
      const text = String(raw || '').trim()
      if (!text || loading) return

      setInput('')
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text, at: Date.now() },
      ])
      setLoading(true)

      const { ok, data } = await apiFetch('/api/ai/chat', {
        method: 'POST',
        token,
        body: { message: text, context, history: aiChatHistory(messages) },
      })

      const reply = ok
        ? data?.reply || data?.message || data?.text || 'Done.'
        : data?.message ||
          'The assistant is unavailable right now. Please try again in a moment.'

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply,
          sources: ok && Array.isArray(data?.sources) ? data.sources : [],
          error: !ok,
          at: Date.now(),
        },
      ])
      setLoading(false)
      inputRef.current?.focus()
    },
    [context, loading, messages, token]
  )

  const onSubmit = (e) => {
    e.preventDefault()
    ask(input)
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      ask(input)
    }
  }

  const reset = () => {
    setMessages([WELCOME])
    setInput('')
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
    inputRef.current?.focus()
  }

  const isFresh = messages.length <= 1

  return (
    <div className="gd-ai-page">
      <header className="gd-ai-hero">
        <div className="gd-ai-hero-main">
          <span className="gd-ai-hero-badge">
            <img src={chatbotIcon} alt="" />
          </span>
          <div>
            <h1 className="gd-ai-hero-title">AI Travel Assistant</h1>
            <p className="gd-ai-hero-sub">
              <span className="gd-ai-dot" aria-hidden="true" />
              Online · instant answers about travelling in Nepal
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={reset}
          className="gd-ai-reset"
          disabled={isFresh && !loading}
        >
          <RotateCcw className="h-4 w-4" />
          New chat
        </button>
      </header>

      <section className="gd-ai-shell">
        <div className="gd-ai-stream">
          {messages.map((m) => {
            const isUser = m.role === 'user'
            return (
              <article
                key={m.id}
                className={`gd-ai-row${isUser ? ' is-user' : ''}`}
              >
                {!isUser ? (
                  <span className="gd-ai-avatar">
                    <img src={chatbotIcon} alt="" />
                  </span>
                ) : null}

                <div className="gd-ai-bubble-wrap">
                  <div
                    className={`gd-ai-bubble${isUser ? ' is-user' : ''}${
                      m.error ? ' is-error' : ''
                    }`}
                  >
                    <MarkdownMessage text={m.text} className="gd-chat-text" />

                    {m.sources?.length ? (
                      <div className="gd-ai-sources">
                        {m.sources.slice(0, 4).map((s, idx) => (
                          <span
                            // eslint-disable-next-line react/no-array-index-key
                            key={`${s.type || 'src'}-${idx}`}
                            className="gd-source-pill"
                            title={s.label || ''}
                          >
                            <Sparkles className="h-3 w-3" />
                            {s.label || 'Source'}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="gd-ai-meta">
                    {m.at ? <time>{timeLabel(m.at)}</time> : null}
                    {!isUser && m.id !== 'welcome' ? (
                      <CopyButton text={m.text} />
                    ) : null}
                  </div>
                </div>
              </article>
            )
          })}

          {loading ? (
            <article className="gd-ai-row">
              <span className="gd-ai-avatar">
                <img src={chatbotIcon} alt="" />
              </span>
              <div className="gd-ai-bubble">
                <span className="gd-ai-typing" aria-label="Assistant is typing">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            </article>
          ) : null}

          <div ref={bottomRef} />
        </div>

        {isFresh ? (
          <div className="gd-ai-suggest">
            <p className="gd-ai-suggest-label">Try asking</p>
            <div className="gd-ai-chips">
              {QUICK_PROMPTS.map(({ icon: Icon, label, prompt }) => (
                <button
                  key={label}
                  type="button"
                  className="gd-ai-chip"
                  onClick={() => ask(prompt)}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="gd-ai-composer">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask about destinations, budgets, treks, permits…"
            className="gd-ai-input"
          />
          <button
            type="submit"
            className="gd-ai-send"
            disabled={loading || !input.trim()}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
        <p className="gd-ai-hint">
          Press Enter to send · Shift + Enter for a new line
        </p>
      </section>
    </div>
  )
}
