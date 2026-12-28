import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../utils/api'

const EMPTY = {
  bookings: 0,
  chat: 0,
  support: 0,
  announcements: 0,
  kyc: 0,
  payments: 0,
  offers: 0,
  verifications: 0,
  listings: 0,
  hotelOffers: 0,
  reports: 0,
  contacts: 0,
}

const USER_SEEN = [
  { prefix: '/tourist/bookings', section: 'bookings' },
  { prefix: '/tourist/support', section: 'support' },
  { prefix: '/tourist/announcements', section: 'announcements' },
  { prefix: '/hotel/support', section: 'support' },
  { prefix: '/hotel/announcements', section: 'announcements' },
  { prefix: '/hotel/kyc', section: 'kyc' },
  { prefix: '/hotel/offers', section: 'offers' },
  { prefix: '/guide/support', section: 'support' },
  { prefix: '/guide/announcements', section: 'announcements' },
  { prefix: '/guide/kyc', section: 'kyc' },
  { prefix: '/provider/support', section: 'support' },
  { prefix: '/provider/announcements', section: 'announcements' },
  { prefix: '/provider/kyc', section: 'kyc' },
]

const ADMIN_SEEN = [
  { prefix: '/admin/verifications', key: 'verifications' },
  { prefix: '/admin/listings', key: 'listings' },
  { prefix: '/admin/bookings', key: 'bookings' },
  { prefix: '/admin/hotel-offers', key: 'hotelOffers' },
  { prefix: '/admin/reports', key: 'reports' },
  { prefix: '/admin/support', key: 'support' },
  { prefix: '/admin/contacts', key: 'contacts' },
]

function matchPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

function userSectionFromPath(pathname) {
  if (matchPrefix(pathname, '/tourist/payments')) return 'payments'
  if (/^\/tourist\/bookings\/[^/]+\/payment\/?$/.test(pathname)) return 'payments'
  return USER_SEEN.find((item) => matchPrefix(pathname, item.prefix))?.section || ''
}

export default function useSidebarCounts() {
  const { token, user } = useAuth()
  const { pathname } = useLocation()
  const [counts, setCounts] = useState(EMPTY)
  const seqRef = useRef(0)

  const load = useCallback(async () => {
    if (!token) return
    const reqId = ++seqRef.current
    const { ok, data } = await apiFetch('/api/notifications/sidebar', { token })
    if (reqId !== seqRef.current) return
    if (ok && data?.counts) {
      setCounts((prev) => ({ ...prev, ...data.counts }))
    }
  }, [token])

  useEffect(() => {
    load()
    const refresh = () => load()
    window.addEventListener('gd:sidebar-updated', refresh)
    window.addEventListener('gd:notifications-updated', refresh)
    window.addEventListener('gd:bookings-updated', refresh)
    window.addEventListener('gd:offers-updated', refresh)
    const id = setInterval(load, 10000)
    return () => {
      window.removeEventListener('gd:sidebar-updated', refresh)
      window.removeEventListener('gd:notifications-updated', refresh)
      window.removeEventListener('gd:bookings-updated', refresh)
      window.removeEventListener('gd:offers-updated', refresh)
      clearInterval(id)
    }
  }, [load])

  useEffect(() => {
    if (!token || !user?.role) return undefined

    async function markSeen() {
      if (user.role === 'admin') {
        const key = ADMIN_SEEN.find((item) => matchPrefix(pathname, item.prefix))
          ?.key
        if (!key) return
        const reqId = ++seqRef.current
        setCounts((prev) => ({ ...prev, [key]: 0 }))
        const { ok, data } = await apiFetch('/api/admin/queues/seen', {
          method: 'POST',
          token,
          body: { key },
        })
        if (reqId !== seqRef.current) return
        if (ok && data?.queues) {
          setCounts((prev) => ({ ...prev, ...data.queues }))
        }
        return
      }

      const section = userSectionFromPath(pathname)
      if (!section) return
      const reqId = ++seqRef.current
      if (section === 'payments') {
        setCounts((prev) => ({ ...prev, payments: 0 }))
      }
      const { ok, data } = await apiFetch('/api/notifications/sidebar/seen', {
        method: 'POST',
        token,
        body: { section },
      })
      if (reqId !== seqRef.current) return
      if (ok && data?.counts) {
        setCounts((prev) => ({ ...prev, ...data.counts }))
      }
    }

    markSeen()
    const id = setInterval(markSeen, 15000)
    return () => clearInterval(id)
  }, [pathname, token, user?.role])

  return useMemo(() => counts, [counts])
}

export function badgeFor(counts, key) {
  return Number(counts?.[key]) || 0
}
