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
import { aiChatHistory } from '../../utils/aiChatHistory'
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
          history: aiChatHistory(chatMessages),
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
    <div className="gd-contact-card gd-contact-chat">
      <div className="gd-contact-chat-toolbar">
        <div className="gd-contact-chat-tabs">
          <button
            type="button"
            className={activeTab === 'chat' ? 'is-active' : ''}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat Support
            <span>Live</span>
          </button>
          <button
            type="button"
            className={activeTab === 'tickets' ? 'is-active' : ''}
            onClick={() => setActiveTab('tickets')}
          >
            <Ticket className="h-3.5 w-3.5" />
            Support Tickets
          </button>
        </div>
        <span className="gd-contact-chat-badge">24/7 Desk</span>
      </div>

      {activeTab === 'chat' ? (
        <div className="gd-contact-chat-body">
          <div className="gd-contact-chat-stream">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`gd-contact-chat-msg ${msg.role === 'user' ? 'is-user' : ''}`}
              >
                {msg.role === 'assistant' ? (
                  <span className="gd-contact-chat-avatar">
                    <Bot className="h-3.5 w-3.5" />
                  </span>
                ) : null}
                <div className="gd-contact-chat-bubble">
                  {msg.role === 'user' ? (
                    <p>{msg.text}</p>
                  ) : (
                    <MarkdownMessage text={msg.text} />
                  )}
                </div>
              </div>
            ))}

            {chatLoading ? (
              <div className="gd-contact-chat-msg">
                <span className="gd-contact-chat-avatar">
                  <Bot className="h-3.5 w-3.5" />
                </span>
                <div className="gd-contact-chat-bubble is-pending">
                  Preparing support answer…
                </div>
              </div>
            ) : null}
            <div ref={streamEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              sendChat()
            }}
            className="gd-contact-chat-form"
          >
            <button
              type="button"
              onClick={resetChat}
              className="gd-contact-chat-reset"
              title="Reset conversation"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about cancellations, refunds, bookings…"
              disabled={chatLoading}
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="gd-contact-chat-send"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>

          <button
            type="button"
            onClick={() => setActiveTab('tickets')}
            className="gd-contact-chat-switch"
          >
            Need human admin review? Switch to tickets →
          </button>
        </div>
      ) : (
        <div className="gd-contact-tickets">
          <div>
            <div className="gd-contact-tickets-head">
              <span className="gd-tk-icon">
                <Ticket className="h-4 w-4" />
              </span>
              <div>
                <h3>Support tickets</h3>
                <p>
                  Open a tracked ticket with any email. Replies land on your private ticket page.
                </p>
              </div>
            </div>

            <ul>
              <li className="gd-tk-contact-cta">
                <Mail className="h-4 w-4" />
                <div>
                  <strong>Create with email</strong>
                  <p>No account needed. We send your ticket number and private link.</p>
                </div>
              </li>
              <li className="gd-tk-contact-cta">
                <Search className="h-4 w-4" />
                <div>
                  <strong>Track anytime</strong>
                  <p>Open the email link, or look up your ticket ID with the same email.</p>
                </div>
              </li>
            </ul>
          </div>

          <div className="gd-contact-tickets-actions">
            <Button to="/tickets">
              Open ticket portal
              <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </Button>
            <Link to="/tickets">Track existing ticket</Link>
          </div>
        </div>
      )}
    </div>
  )
}
