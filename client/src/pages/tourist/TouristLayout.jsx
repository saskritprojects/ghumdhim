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
  Flag,
} from 'lucide-react'
import useSidebarCounts, { badgeFor } from '../../hooks/useSidebarCounts'

export default function TouristLayout() {
  const counts = useSidebarCounts()

  const navLinks = [
    { to: '/tourist', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/tourist/analytics', label: 'Analytics', icon: BarChart2 },
    { to: '/tourist/trips', label: 'My Trips', icon: Map },
    { to: '/tourist/package', label: 'Custom package', icon: Package },
    {
      to: '/tourist/bookings',
      label: 'Bookings',
      icon: BookOpen,
      badge: badgeFor(counts, 'bookings'),
    },
    {
      to: '/tourist/payments',
      label: 'Payments',
      icon: Wallet,
      badge: badgeFor(counts, 'payments'),
    },
    { to: '/tourist/wishlist', label: 'Wishlist', icon: Heart },
    { to: '/tourist/calendar', label: 'Calendar', icon: Calendar },
    {
      to: '/tourist/chat',
      label: 'Messages',
      icon: MessageSquare,
      badge: badgeFor(counts, 'chat'),
    },
    {
      to: '/tourist/announcements',
      label: 'Announcements',
      icon: Megaphone,
      badge: badgeFor(counts, 'announcements'),
    },
    { to: '/tourist/ai', label: 'AI Assistant', icon: Sparkles },
    { to: '/tourist/reports', label: 'My Reports', icon: Flag },
    {
      to: '/tourist/support',
      label: 'Support',
      icon: LifeBuoy,
      badge: badgeFor(counts, 'support'),
    },
  ]

  return <DashboardLayout title="Tourist Console" navLinks={navLinks} />
}
