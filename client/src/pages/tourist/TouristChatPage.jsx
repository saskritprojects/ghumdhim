import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Send } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { useSocket } from '../../hooks/useSocket'
import './touristChat.css'

function formatMsgTime(value) {
  if (!value) return ''
  try {
    return new Date(value).toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

function formatListTime(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay) {
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function dayLabel(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return 'Today'
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

function conversationName(c) {
  return (
    c.hotel?.name ||
    c.guide?.name ||
    c.activity?.name ||
    c.package?.name ||
    c.provider?.name ||
    c.provider?.businessName ||
    'Conversation'
  )
}

function conversationKind(c) {
  if (c.providerRole === 'hotel' || c.hotel) return 'Hotel'
  if (c.providerRole === 'guide' || c.guide) return 'Guide'
  if (c.activity) return 'Activity'
  if (c.package) return 'Package'
  return 'Host'
}

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
}

function bookHref(c) {
  if (c.hotel?.slug) return `/hotels/${c.hotel.slug}`
  if (c.hotel || c.hotelId) return '/hotels'
  if (c.guide?.slug) return `/guides/${c.guide.slug}`
  if (c.guide || c.guideId) return '/guides'
  if (c.activity?.slug) return `/activities/${c.activity.slug}`
  if (c.activity || c.activityId) return '/activities'
  if (c.package?.slug) return `/packages/${c.package.slug}`
  if (c.package || c.packageId) return '/packages'
  return null
}

function profileHref(c) {
  if (c.hotel?.slug) return `/hotels/${c.hotel.slug}`
  if (c.guide?.slug) return `/guides/${c.guide.slug}`
  if (c.activity?.slug) return `/activities/${c.activity.slug}`
  if (c.package?.slug) return `/packages/${c.package.slug}`
  return bookHref(c)
}

function meetHint(c) {
  if (c.hotel) {
    return c.hotel.location || c.hotel.name || null
  }
  if (c.guide) {
    return c.guide.meetingPointDefault || c.guide.location || c.guide.name || null
  }
  if (c.activity) {
    return c.activity.location || c.activity.name || null
  }
  if (c.package?.location) return c.package.location
  return null
}

function msgBody(m) {
  return m.text || m.message || m.body || ''
}

function convId(c) {
  return c.id || c._id
}

export default function TouristChatPage() {
  const { token, user } = useAuth()
  const [routeParams, setRouteParams] = useSearchParams()
  const { getSocket, connected } = useSocket(token)
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [mobilePane, setMobilePane] = useState('list')
  const [previews, setPreviews] = useState({})
  const endRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      const { ok, data } = await apiFetch('/api/chat/conversations', { token })
      if (!cancelled) {
        const list = ok
          ? data?.items || data?.conversations || (Array.isArray(data) ? data : [])
          : []
        setConversations(list)
        const requestedId = routeParams.get('conversation')
        const requested = requestedId
          ? list.find((item) => String(convId(item)) === String(requestedId))
          : null
        if (requested || list[0]) {
          setActiveId(convId(requested || list[0]))
        }
        setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [token, routeParams])

  useEffect(() => {
    if (!activeId) {
      setMessages([])
      return undefined
    }
    let cancelled = false
    async function loadMsgs() {
      const { ok, data } = await apiFetch(
        `/api/chat/conversations/${activeId}/messages`,
        { token }
      )
      if (!cancelled) {
        const list = ok
          ? data?.items || data?.messages || (Array.isArray(data) ? data : [])
          : []
        setMessages(list)
        const last = list[list.length - 1]
        if (last) {
          setPreviews((p) => ({ ...p, [String(activeId)]: msgBody(last) }))
        }
        setConversations((prev) =>
          prev.map((c) =>
            String(convId(c)) === String(activeId)
              ? { ...c, touristUnread: 0 }
              : c
          )
        )
        window.dispatchEvent(new Event('gd:sidebar-updated'))
      }
    }
    loadMsgs()

    const socket = getSocket()
    if (socket) {
      socket.emit('chat:join', activeId)
      const onMsg = (payload) => {
        if (String(payload.conversationId) !== String(activeId)) return
        const m = payload.message
        setMessages((prev) => {
          if (prev.some((x) => String(x._id || x.id) === String(m._id || m.id))) {
            return prev
          }
          return [...prev, m]
        })
        setPreviews((p) => ({ ...p, [String(activeId)]: msgBody(m) }))
        loadMsgs()
      }
      socket.on('chat:message', onMsg)
      return () => {
        cancelled = true
        socket.emit('chat:leave', activeId)
        socket.off('chat:message', onMsg)
      }
    }

    return () => {
      cancelled = true
    }
  }, [activeId, token, connected])

  useEffect(() => {
    const socket = getSocket()
    if (!socket) return undefined
    const onMsg = (payload) => {
      const cid = String(payload.conversationId)
      const m = payload.message
      const mine =
        String(m.sender) === String(user?.id) ||
        String(m.sender?._id) === String(user?.id)
      setPreviews((p) => ({ ...p, [cid]: msgBody(m) }))
      setConversations((prev) => {
        const next = prev.map((c) => {
          if (String(convId(c)) !== cid) return c
          return {
            ...c,
            lastMessageAt: m.createdAt || new Date().toISOString(),
            touristUnread:
              mine || cid === String(activeId)
                ? c.touristUnread || 0
                : (c.touristUnread || 0) + 1,
          }
        })
        next.sort(
          (a, b) =>
            new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
        )
        return next
      })
    }
    socket.on('chat:message', onMsg)
    return () => socket.off('chat:message', onMsg)
  }, [connected, token, activeId, user])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, activeId])

  const send = async (e) => {
    e?.preventDefault?.()
    if (!text.trim() || !activeId || sending) return
    const body = text.trim()
    setText('')
    setSending(true)
    const { ok, data } = await apiFetch(
      `/api/chat/conversations/${activeId}/messages`,
      { method: 'POST', token, body: { body } }
    )
    setSending(false)
    if (ok) {
      const m = data?.message || {
        id: Date.now(),
        body,
        mine: true,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => {
        if (prev.some((x) => String(x._id || x.id) === String(m._id || m.id))) {
          return prev
        }
        return [...prev, { ...m, mine: true }]
      })
      setPreviews((p) => ({ ...p, [String(activeId)]: body }))
      setConversations((prev) => {
        const next = prev.map((c) =>
          String(convId(c)) === String(activeId)
            ? { ...c, lastMessageAt: new Date().toISOString() }
            : c
        )
        next.sort(
          (a, b) =>
            new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0)
        )
        return next
      })
    } else {
      setText(body)
    }
  }

  const isMine = (m) =>
    m.mine ||
    m.fromMe ||
    String(m.sender) === String(user?.id) ||
    String(m.sender?._id) === String(user?.id)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter((c) =>
      conversationName(c).toLowerCase().includes(q)
    )
  }, [conversations, search])

  const active = conversations.find(
    (c) => String(convId(c)) === String(activeId)
  )
  const bookTo = active ? bookHref(active) : null
  const profileTo = active ? profileHref(active) : null
  const meet = active ? meetHint(active) : null
  const activeName = active ? conversationName(active) : ''

  const openThread = (id) => {
    setActiveId(id)
    setRouteParams({ conversation: String(id) }, { replace: true })
    setMobilePane('thread')
  }

  const onComposerKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  let lastDay = ''

  return (
    <div
      className={`gd-tourist-chat ${
        mobilePane === 'thread' ? 'gd-tourist-chat--thread-open' : ''
      }`.trim()}
    >
      <aside className="gd-tourist-chat-rail">
        <div className="gd-tourist-chat-rail-head">
          <div>
            <span className="gd-tourist-chat-rail-kicker">Inbox</span>
            <h1 className="gd-tourist-chat-rail-title">Messages</h1>
          </div>
          <em
            className={`gd-tourist-chat-status ${
              connected ? 'gd-tourist-chat-status--live' : ''
            }`.trim()}
          >
            {connected ? 'Live' : 'Connecting'}
          </em>
        </div>
        <label className="gd-tourist-chat-search">
          <input
            className="gd-tourist-chat-search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hosts…"
          />
        </label>
        {loading ? (
          <ul className="gd-tourist-chat-list">
            {[0, 1, 2].map((n) => (
              <li
                key={n}
                className="gd-tourist-chat-row gd-tourist-chat-row--skeleton"
              />
            ))}
          </ul>
        ) : conversations.length === 0 ? (
          <div className="gd-tourist-chat-empty-rail">
            <p>No threads yet.</p>
            <p>Open a hotel, guide, activity, or package and tap Chat.</p>
            <div className="gd-tourist-chat-empty-links">
              <Link to="/hotels">Hotels</Link>
              <Link to="/guides">Guides</Link>
              <Link to="/activities">Activities</Link>
              <Link to="/packages">Packages</Link>
            </div>
          </div>
        ) : (
          <ul className="gd-tourist-chat-list">
            {filtered.length === 0 ? (
              <li className="gd-tourist-chat-empty-rail">
                <p>No names match that search.</p>
              </li>
            ) : (
              filtered.map((c) => {
                const id = convId(c)
                const unread = c.touristUnread || 0
                const name = conversationName(c)
                const toProfile = profileHref(c)
                const on = String(activeId) === String(id)
                return (
                  <li key={id}>
                    <div
                      className={`gd-tourist-chat-row ${
                        on ? 'gd-tourist-chat-row--active' : ''
                      } ${unread ? 'gd-tourist-chat-row--unread' : ''}`.trim()}
                    >
                      {toProfile ? (
                        <Link
                          to={toProfile}
                          className="gd-tourist-chat-ava gd-tourist-chat-ava-link"
                          title={`Open ${name} profile`}
                        >
                          {initials(name)}
                        </Link>
                      ) : (
                        <span className="gd-tourist-chat-ava">
                          {initials(name)}
                        </span>
                      )}
                      <button
                        type="button"
                        className="gd-tourist-chat-row-main"
                        onClick={() => openThread(id)}
                      >
                        <span className="gd-tourist-chat-row-copy">
                          <strong className="gd-tourist-chat-name">{name}</strong>
                          <small className="gd-tourist-chat-sub">
                            {previews[String(id)] ||
                              conversationKind(c) ||
                              'Conversation'}
                          </small>
                        </span>
                        <span className="gd-tourist-chat-row-meta">
                          <time className="gd-tourist-chat-row-time">
                            {formatListTime(c.lastMessageAt)}
                          </time>
                          {unread > 0 ? (
                            <b className="gd-tourist-chat-unread-badge">
                              {unread > 9 ? '9+' : unread}
                            </b>
                          ) : null}
                        </span>
                      </button>
                    </div>
                  </li>
                )
              })
            )}
          </ul>
        )}
      </aside>

      <section className="gd-tourist-chat-thread">
        {!active ? (
          <div className="gd-tourist-chat-blank">
            <span className="gd-tourist-chat-blank-num">01</span>
            <h2 className="gd-tourist-chat-blank-title">Pick a conversation</h2>
            <p className="gd-tourist-chat-blank-copy">
              Your travel-provider threads will open here.
            </p>
          </div>
        ) : (
          <>
            <header className="gd-tourist-chat-thread-head">
              <button
                type="button"
                className="gd-tourist-chat-back"
                onClick={() => setMobilePane('list')}
                aria-label="Back to inbox"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              {profileTo ? (
                <Link
                  to={profileTo}
                  className="gd-tourist-chat-profile"
                  title={`Open ${activeName} profile`}
                >
                  <span className="gd-tourist-chat-ava">
                    {initials(activeName)}
                  </span>
                  <div className="gd-tourist-chat-thread-who">
                    <strong className="gd-tourist-chat-name">
                      {activeName}
                    </strong>
                    <small className="gd-tourist-chat-sub">
                      {conversationKind(active)}
                    </small>
                  </div>
                </Link>
              ) : (
                <>
                  <span className="gd-tourist-chat-ava">
                    {initials(activeName)}
                  </span>
                  <div className="gd-tourist-chat-thread-who">
                    <strong className="gd-tourist-chat-name">
                      {activeName}
                    </strong>
                    <small className="gd-tourist-chat-sub">
                      {conversationKind(active)}
                    </small>
                  </div>
                </>
              )}
              {bookTo ? (
                <Link to={bookTo} className="gd-tourist-chat-view-link">
                  View
                </Link>
              ) : null}
            </header>

            {meet ? (
              <p className="gd-tourist-chat-meet">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{meet}</span>
              </p>
            ) : null}

            <div className="gd-tourist-chat-stream">
              {messages.length === 0 ? (
                <div className="gd-tourist-chat-blank gd-tourist-chat-blank--soft">
                  <h2 className="gd-tourist-chat-blank-title">Say hello</h2>
                  <p className="gd-tourist-chat-blank-copy">
                    This thread is empty. Ask about availability, dates, or
                    details.
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const mine = isMine(m)
                  const day = dayLabel(m.createdAt)
                  const showDay = day && day !== lastDay
                  lastDay = day
                  return (
                    <div
                      key={m.id || m._id || m.createdAt}
                      className="gd-tourist-chat-msg-group"
                    >
                      {showDay ? (
                        <p className="gd-tourist-chat-day">{day}</p>
                      ) : null}
                      <div
                        className={`gd-tourist-chat-bubble ${
                          mine ? 'gd-tourist-chat-bubble--mine' : ''
                        }`.trim()}
                      >
                        <p className="gd-tourist-chat-bubble-text">
                          {msgBody(m)}
                        </p>
                        <time className="gd-tourist-chat-bubble-time">
                          {formatMsgTime(m.createdAt)}
                          {mine ? (m.readAt ? ' · Seen' : ' · Sent') : ''}
                        </time>
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={endRef} />
            </div>

            <form className="gd-tourist-chat-compose" onSubmit={send}>
              <textarea
                className="gd-tourist-chat-compose-input"
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onComposerKey}
                placeholder={`Message ${activeName}…`}
              />
              <button
                type="submit"
                className="gd-tourist-chat-send"
                disabled={sending || !text.trim()}
              >
                <Send className="h-4 w-4" />
                Send
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
