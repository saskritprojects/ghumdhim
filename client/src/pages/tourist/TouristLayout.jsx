import { useEffect, useState } from 'react'
import DashboardLayout from '../../components/dashboard/DashboardLayout'
import {
  LayoutDashboard,
  Map,
  Heart,
  MessageSquare,
  Sparkles,
  LifeBuoy,
  Calendar,
  BookOpen,
  Package,
  Wallet,
  BarChart2,
  Megaphone,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'

export default function TouristLayout() {
  const { token } = useAuth()
  const [chatUnread, setChatUnread] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const { ok, data } = await apiFetch('/api/chat/conversations', { token })
      if (cancelled || !ok) return
      const list =
        data?.items || data?.conversations || (Array.isArray(data) ? data : [])
      const total = list.reduce(
        (s, c) => s + (Number(c.touristUnread) || 0),
        0
      )
      setChatUnread(total)
    }
    load()
    const t = setInterval(load, 30000)
    return () => {
      cancelled = true
      clearInterval(t)
    }
  }, [token])

  const navLinks = [
    { to: '/tourist', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/tourist/analytics', label: 'Analytics', icon: BarChart2 },
    { to: '/tourist/trips', label: 'My Trips', icon: Map },
    { to: '/tourist/package', label: 'Custom package', icon: Package },
    { to: '/tourist/bookings', label: 'Bookings', icon: BookOpen },
    { to: '/tourist/payments', label: 'Payments', icon: Wallet },
    { to: '/tourist/wishlist', label: 'Wishlist', icon: Heart },
    { to: '/tourist/calendar', label: 'Calendar', icon: Calendar },
    {
      to: '/tourist/chat',
      label: 'Messages',
      icon: MessageSquare,
      badge: chatUnread,
    },
    { to: '/tourist/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/tourist/ai', label: 'AI Assistant', icon: Sparkles },
    { to: '/tourist/support', label: 'Support', icon: LifeBuoy },
  ]

  return <DashboardLayout title="Tourist Console" navLinks={navLinks} />
}
