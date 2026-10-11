import { useCallback, useEffect, useMemo, useState } from 'react'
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

export default function AdminLayout() {
  const { token } = useAuth()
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

  useEffect(() => {
    loadQueues()
    const id = setInterval(loadQueues, 60000)
    return () => clearInterval(id)
  }, [loadQueues])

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
      title="Admin console"
      navLinks={navLinks}
      headerMode="admin"
    />
  )
}
