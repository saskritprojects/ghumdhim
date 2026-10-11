import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, ChevronRight } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { dashboardPathForRole } from '../../utils/roles'
import { notificationLink } from '../../utils/notificationLink'

const POLL_MS = 30000

export default function NotificationBell() {
  const { token, isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const menuRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    const { ok, data } = await apiFetch('/api/notifications', { token })
    setLoading(false)
    if (!ok) {
      return
    }
    const list =
      data?.items ||
      data?.notifications ||
      (Array.isArray(data) ? data : [])
    setItems(list)
    setUnread(
      data?.unreadCount ??
        data?.unread ??
        list.filter((n) => !n.read && !n.isRead).length
    )
  }, [token])

  useEffect(() => {
    if (!isAuthenticated) return undefined
    load()
    const id = setInterval(load, POLL_MS)
    const refresh = () => load()
    window.addEventListener('gd:notifications-updated', refresh)
    return () => {
      clearInterval(id)
      window.removeEventListener('gd:notifications-updated', refresh)
    }
  }, [isAuthenticated, load])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  const openItem = async (n) => {
    const id = n.id || n._id
    const wasUnread = !n.read && !n.isRead
    if (id && wasUnread) {
      await apiFetch(`/api/notifications/${id}/read`, {
        method: 'PATCH',
        token,
      })
      setItems((prev) =>
        prev.map((item) =>
          (item.id || item._id) === id ? { ...item, isRead: true } : item
        )
      )
      setUnread((count) => Math.max(0, count - 1))
      window.dispatchEvent(new Event('gd:notifications-updated'))
    }
    setOpen(false)
    navigate(notificationLink(n, user?.role))
  }

  const markAll = async () => {
    const { ok } = await apiFetch('/api/notifications/read-all', {
      method: 'POST',
      token,
    })
    if (!ok) return
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })))
    setUnread(0)
    window.dispatchEvent(new Event('gd:notifications-updated'))
  }

  const seeAll = () => {
    setOpen(false)
    navigate(`${dashboardPathForRole(user?.role)}/notifications`)
  }

  if (!isAuthenticated) return null

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        aria-label="Notifications"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-full p-2 text-muted transition hover:bg-surface hover:text-brand"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-label="Notifications"
            className="absolute right-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-gd-xl border border-line bg-white shadow-gd-card"
          >
            <div className="flex items-center justify-between border-b border-line px-gd-4 py-gd-3">
              <div>
                <p className="gd-label text-ink">Notifications</p>
                <p className="gd-caption mt-0.5 text-muted">
                  {unread ? `${unread} unread` : 'You are all caught up'}
                </p>
              </div>
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={markAll}
                  className="inline-flex items-center gap-1 gd-caption font-semibold text-brand hover:text-brand-dark"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all as read
                </button>
              ) : null}
            </div>
            <ul className="max-h-72 overflow-y-auto">
              {loading && items.length === 0 ? (
                <li className="px-gd-4 py-gd-6 text-center gd-caption text-muted">
                  Loading notifications…
                </li>
              ) : items.length === 0 ? (
                <li className="px-gd-4 py-gd-6 text-center gd-caption text-muted">
                  No notifications yet
                </li>
              ) : (
                items.slice(0, 12).map((n) => {
                  const unreadItem = !n.read && !n.isRead
                  return (
                    <li key={n.id || n._id || n.title}>
                      <button
                        type="button"
                        onClick={() => openItem(n)}
                        className={`w-full border-b border-line px-gd-4 py-gd-3 text-left last:border-0 hover:bg-surface ${
                          unreadItem ? 'bg-brand-soft/30' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {unreadItem ? (
                            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <p className="gd-body-sm font-semibold text-ink">
                              {n.title || n.message || 'Update'}
                            </p>
                        {n.body || n.message ? (
                          <p className="gd-caption mt-0.5 line-clamp-2 text-muted">
                            {n.body || (n.title ? n.message : '')}
                          </p>
                        ) : null}
                          </div>
                        </div>
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
            <div className="border-t border-line p-2">
              <button
                type="button"
                onClick={seeAll}
                className="flex w-full items-center justify-center gap-1 rounded-gd-lg px-3 py-2 gd-body-sm font-semibold text-brand transition hover:bg-brand-soft"
              >
                See all notifications
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
