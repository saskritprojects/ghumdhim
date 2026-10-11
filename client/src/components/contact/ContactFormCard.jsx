import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MessageSquare,
  Ticket,
  Send,
  RotateCcw,
  Bot,
  ArrowRight,
  Mail,
  Search,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { MarkdownMessage } from '../../utils/markdownMessage'
import Button from '../ui/Button'

export default function ContactFormCard() {
  const { user, token } = useAuth()
  const [activeTab, setActiveTab] = useState('chat') // 'chat' | 'tickets'
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatMessages, setChatMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! Welcome to GhumDhim Support. Ask anything about booking policies, cancellations, refunds, Khalti payments, or travel planning. Our assistant is available 24/7.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ])
  const streamEndRef = useRef(null)

  useEffect(() => {
    if (activeTab === 'chat') {
      streamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [activeTab, chatMessages, chatLoading])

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
            page: 'contact',
          },
        },
      })

      const replyText = ok && data?.reply
        ? data.reply
        : 'Thank you for your question. You can also submit a formal ticket with our team under the Support Tickets tab.'

      setChatMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: replyText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: 'Unable to reach assistant. Please try again or open a ticket through the Support Tickets tab.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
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
        text: 'Namaste! Welcome to GhumDhim Support. How can we help you today?',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ])
  }

  return (
    <div className="rounded-gd-xl border border-line bg-white p-gd-4 sm:p-gd-5 flex flex-col h-[520px] justify-between">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between border-b border-line pb-3 mb-3 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-gd-md text-[12px] font-bold transition ${
              activeTab === 'chat'
                ? 'bg-emerald-800 text-white'
                : 'bg-surface text-ink hover:bg-slate-200'
            }`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat Support
            <span className="text-[9.5px] font-extrabold uppercase px-1 rounded bg-white/20">Live</span>
          </button>
          <button
            type="button"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-gd-md text-[12px] font-bold transition ${
              activeTab === 'tickets'
                ? 'bg-emerald-800 text-white'
                : 'bg-surface text-ink hover:bg-slate-200'
            }`}
            onClick={() => setActiveTab('tickets')}
          >
            <Ticket className="h-3.5 w-3.5" />
            Support Tickets
          </button>
        </div>

        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
          24/7 Desk
        </span>
      </div>

      {/* Mode 1: Instant Chat Support */}
      {activeTab === 'chat' ? (
        <div className="flex flex-col flex-1 min-h-0 justify-between">
          {/* Messages Stream - perfectly fits container height */}
          <div className="flex-1 overflow-y-auto space-y-2.5 p-3 bg-slate-50 border border-line rounded-gd-lg">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' ? (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-emerald-800 text-white mt-0.5">
                    <Bot className="h-3.5 w-3.5" />
                  </span>
                ) : null}
                <div
                  className={`max-w-[85%] rounded px-3 py-2 text-[12px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-emerald-800 text-white'
                      : 'bg-white text-slate-800 border border-slate-200 shadow-sm'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  ) : (
                    <MarkdownMessage text={msg.text} />
                  )}
                </div>
              </div>
            ))}

            {chatLoading ? (
              <div className="flex gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-emerald-800 text-white">
                  <Bot className="h-3.5 w-3.5" />
                </span>
                <div className="bg-white border border-slate-200 rounded px-3 py-1.5 text-[11.5px] text-slate-500 animate-pulse">
                  Preparing support answer…
                </div>
              </div>
            ) : null}
            <div ref={streamEndRef} />
          </div>

          {/* Chat Input Bar */}
          <div className="shrink-0 pt-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                sendChat()
              }}
              className="flex gap-1.5"
            >
              <button
                type="button"
                onClick={resetChat}
                className="p-2 border border-line rounded hover:bg-slate-100 text-slate-500"
                title="Reset conversation"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about cancellations, refunds, bookings…"
                className="flex-1 px-3 py-2 text-[12.5px] border border-line rounded outline-none focus:border-emerald-700"
                disabled={chatLoading}
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white text-[12px] font-bold rounded flex items-center gap-1"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>

            <div className="mt-2 text-right">
              <button
                type="button"
                onClick={() => setActiveTab('tickets')}
                className="text-[11px] text-emerald-800 hover:underline font-semibold"
              >
                Need human admin review? Switch to tickets →
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Mode 2: Support Tickets Helpdesk */
        <div className="flex flex-col justify-between flex-1 min-h-0">
          <div>
            <div className="flex items-start gap-3">
              <span className="gd-tk-icon">
                <Ticket className="h-4 w-4" />
              </span>
              <div>
                <h3 className="gd-h4 text-ink font-bold">Support tickets</h3>
                <p className="gd-body-sm mt-1 text-muted text-xs">
                  Open a tracked ticket with any email. Replies land on your private ticket page.
                </p>
              </div>
            </div>

            <ul className="mt-6 space-y-3">
              <li className="gd-tk-contact-cta">
                <Mail className="h-4 w-4 text-emerald-700" />
                <div>
                  <strong>Create with email</strong>
                  <p>No account needed. We send your ticket number and private link.</p>
                </div>
              </li>
              <li className="gd-tk-contact-cta">
                <Search className="h-4 w-4 text-emerald-700" />
                <div>
                  <strong>Track anytime</strong>
                  <p>Open the email link, or look up GD-#### with the same email.</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 pt-3 border-t border-line shrink-0">
            <Button to="/tickets" className="min-w-[140px] text-xs py-2">
              Open ticket portal
              <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </Button>
            <Link
              to="/tickets"
              className="inline-flex h-9 items-center px-2 text-[12px] font-semibold text-brand hover:underline"
            >
              Track existing ticket
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
