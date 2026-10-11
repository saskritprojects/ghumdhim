import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  CircleAlert,
  MessageCircle,
  RefreshCw,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiFetch } from '../utils/api'
import { notificationLink } from '../utils/notificationLink'
import {
  EmptyState,
  PageHeader,
  Panel,
} from '../components/dashboard/DashPrimitives'
import Button from '../components/ui/Button'

const TYPE_ICONS = {
  booking: CalendarClock,
  chat: MessageCircle,
  support: CircleAlert,
}

function isUnread(item) {
  return !item.read && !item.isRead
}

function formatWhen(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function NotificationsPage() {
  const { token, user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [markingAll, setMarkingAll] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/notifications', { token })
    setLoading(false)
    if (!ok) {
      toast.error(data?.message || 'Could not load notifications')
      return
    }
    setItems(
      data?.items ||
        data?.notifications ||
        (Array.isArray(data) ? data : [])
    )
  }, [toast, token])

  useEffect(() => {
    load()
  }, [load])

  const unreadCount = useMemo(
    () => items.filter((item) => isUnread(item)).length,
    [items]
  )

  const visibleItems = useMemo(
    () =>
      filter === 'unread' ? items.filter((item) => isUnread(item)) : items,
    [filter, items]
  )

  const markOne = async (item, openLink = false) => {
    const id = item.id || item._id
    if (id && isUnread(item)) {
      const { ok } = await apiFetch(`/api/notifications/${id}/read`, {
        method: 'PATCH',
        token,
      })
      if (ok) {
        setItems((prev) =>
          prev.map((entry) =>
            (entry.id || entry._id) === id
              ? { ...entry, isRead: true }
              : entry
          )
        )
        window.dispatchEvent(new Event('gd:notifications-updated'))
      }
    }
    if (openLink) navigate(notificationLink(item, user?.role))
  }

  const markAll = async () => {
    if (!unreadCount || markingAll) return
    setMarkingAll(true)
    const { ok, data } = await apiFetch('/api/notifications/read-all', {
      method: 'POST',
      token,
    })
    setMarkingAll(false)
    if (!ok) {
      toast.error(data?.message || 'Could not mark notifications as read')
      return
    }
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })))
    window.dispatchEvent(new Event('gd:notifications-updated'))
    toast.success('All notifications marked as read')
  }

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle="Updates about bookings, messages, support and your account"
        action={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={load}>
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Refresh
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={markAll}
              disabled={!unreadCount || markingAll}
            >
              <CheckCheck className="mr-1.5 h-4 w-4" />
              {markingAll ? 'Marking…' : 'Mark all as read'}
            </Button>
          </div>
        }
      />

      <Panel className="overflow-hidden !p-0">
        <div className="flex items-center justify-between gap-3 border-b border-line px-gd-4 py-gd-3 sm:px-gd-5">
          <div className="flex gap-1 rounded-gd-lg bg-surface p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-gd-md px-3 py-1.5 gd-caption font-bold transition ${
                filter === 'all'
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-gd-md px-3 py-1.5 gd-caption font-bold transition ${
                filter === 'unread'
                  ? 'bg-white text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
        </div>

        {loading ? (
          <p className="px-gd-5 py-gd-8 text-center gd-body-sm text-muted">
            Loading notifications…
          </p>
        ) : visibleItems.length === 0 ? (
          <div className="p-gd-4">
            <EmptyState
              title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              message={
                filter === 'unread'
                  ? 'You are all caught up.'
                  : 'Your account updates will appear here.'
              }
            />
          </div>
        ) : (
          <ul>
            {visibleItems.map((item) => {
              const unread = isUnread(item)
              const Icon = TYPE_ICONS[item.type] || Bell
              const opensElsewhere = !notificationLink(
                item,
                user?.role
              ).endsWith('/notifications')
              return (
                <li
                  key={item.id || item._id}
                  className={`border-b border-line last:border-0 ${
                    unread ? 'bg-brand-soft/20' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3 px-gd-4 py-gd-4 sm:px-gd-5">
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-gd-lg ${
                        unread
                          ? 'bg-brand-soft text-brand'
                          : 'bg-surface text-muted'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <button
                      type="button"
                      onClick={() => markOne(item, true)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="flex flex-wrap items-start justify-between gap-2">
                        <span className="gd-body-sm font-bold text-ink">
                          {item.title || 'Update'}
                        </span>
                        <time className="gd-caption whitespace-nowrap text-muted">
                          {formatWhen(item.createdAt)}
                        </time>
                      </span>
                      <span className="gd-body-sm mt-1 block whitespace-pre-line text-muted">
                        {item.body || item.message}
                      </span>
                      {opensElsewhere ? (
                        <span className="gd-caption mt-2 inline-block font-semibold text-brand">
                          Open details
                        </span>
                      ) : null}
                    </button>
                    {unread ? (
                      <button
                        type="button"
                        onClick={() => markOne(item)}
                        className="mt-1 rounded-full p-2 text-muted transition hover:bg-white hover:text-brand"
                        aria-label={`Mark ${item.title || 'notification'} as read`}
                        title="Mark as read"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Panel>
    </div>
  )
}
