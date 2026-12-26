import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import DashboardLayout from '../../components/dashboard/DashboardLayout'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import {
  LayoutDashboard,
  Users,
  BadgeCheck,
  BookOpen,
  MapPin,
  LifeBuoy,
  Mail,
  Megaphone,
  Flag,
  Star,
  Wallet,
  Home,
  BadgePercent,
  ListChecks,
} from 'lucide-react'

const BASE_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users, badgeKey: null },
  {
    to: '/admin/verifications',
    label: 'Verifications',
    icon: BadgeCheck,
    badgeKey: 'verifications',
  },
  {
    to: '/admin/listings',
    label: 'Listings',
    icon: ListChecks,
  },
  {
    to: '/admin/hotel-offers',
    label: 'Hotel offers',
    icon: BadgePercent,
    badgeKey: 'hotelOffers',
  },
  { to: '/admin/bookings', label: 'Bookings', icon: BookOpen },
  { to: '/admin/payments', label: 'Payments', icon: Wallet },
  { to: '/admin/home-content', label: 'Home content', icon: Home },
  { to: '/admin/destinations', label: 'Destinations', icon: MapPin },
  { to: '/admin/reviews', label: 'Reviews', icon: Star },
  {
    to: '/admin/reports',
    label: 'Reports',
    icon: Flag,
    badgeKey: 'reports',
  },
  {
    to: '/admin/support',
    label: 'Support',
    icon: LifeBuoy,
    badgeKey: 'support',
  },
  {
    to: '/admin/contacts',
    label: 'Contact messages',
    icon: Mail,
    badgeKey: 'contacts',
  },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
]

const QUEUE_PATHS = [
  { prefix: '/admin/verifications', key: 'verifications' },
  { prefix: '/admin/hotel-offers', key: 'hotelOffers' },
  { prefix: '/admin/reports', key: 'reports' },
  { prefix: '/admin/support', key: 'support' },
  { prefix: '/admin/contacts', key: 'contacts' },
]

function queueKeyFromPath(pathname) {
  return QUEUE_PATHS.find((item) => pathname.startsWith(item.prefix))?.key || ''
}

export default function AdminLayout() {
  const { token } = useAuth()
  const location = useLocation()
  const [queues, setQueues] = useState({
    verifications: 0,
    support: 0,
    reports: 0,
    contacts: 0,
    hotelOffers: 0,
  })

  const loadQueues = useCallback(async () => {
    if (!token) return
    const { ok, data } = await apiFetch('/api/admin/queues', { token })
    if (ok && data?.queues) setQueues(data.queues)
  }, [token])

  const markQueueSeen = useCallback(
    async (key) => {
      if (!token || !key) return
      setQueues((prev) => ({ ...prev, [key]: 0 }))
      const { ok, data } = await apiFetch('/api/admin/queues/seen', {
        method: 'POST',
        token,
        body: { key },
      })
      if (ok && data?.queues) setQueues(data.queues)
    },
    [token]
  )

  useEffect(() => {
    loadQueues()
    const id = setInterval(loadQueues, 15000)
    return () => clearInterval(id)
  }, [loadQueues])

  useEffect(() => {
    const key = queueKeyFromPath(location.pathname)
    if (!key) return undefined
    markQueueSeen(key)
    const id = setInterval(() => markQueueSeen(key), 15000)
    return () => clearInterval(id)
  }, [location.pathname, markQueueSeen])

  const navLinks = useMemo(
    () =>
      BASE_LINKS.map((link) => ({
        ...link,
        badge: link.badgeKey ? queues[link.badgeKey] || 0 : 0,
      })),
    [queues]
  )

  return (
    <DashboardLayout
      title="Admin Console"
      navLinks={navLinks}
      headerMode="admin"
    />
  )
}
