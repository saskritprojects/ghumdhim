import DashboardLayout from '../../components/dashboard/DashboardLayout'
import {
  LayoutDashboard,
  BookOpen,
  BedDouble,
  Building2,
  ShieldCheck,
  MessageSquare,
  BarChart3,
  LifeBuoy,
  BadgePercent,
  Sparkles,
  Megaphone,
} from 'lucide-react'
import useSidebarCounts, { badgeFor } from '../../hooks/useSidebarCounts'

export default function HotelLayout() {
  const counts = useSidebarCounts()

  const navLinks = [
    { to: '/hotel', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/hotel/analytics', label: 'Analytics', icon: BarChart3 },
    {
      to: '/hotel/bookings',
      label: 'Bookings',
      icon: BookOpen,
      badge: badgeFor(counts, 'bookings'),
    },
    { to: '/hotel/rooms', label: 'Rooms', icon: BedDouble },
    {
      to: '/hotel/offers',
      label: 'Offers',
      icon: BadgePercent,
      badge: badgeFor(counts, 'offers'),
    },
    { to: '/hotel/profile', label: 'Hotel profile', icon: Building2 },
    {
      to: '/hotel/kyc',
      label: 'KYC Verify',
      icon: ShieldCheck,
      badge: badgeFor(counts, 'kyc'),
    },
    {
      to: '/hotel/chat',
      label: 'Messages',
      icon: MessageSquare,
      badge: badgeFor(counts, 'chat'),
    },
    {
      to: '/hotel/announcements',
      label: 'Announcements',
      icon: Megaphone,
      badge: badgeFor(counts, 'announcements'),
    },
    { to: '/hotel/ai', label: 'AI Assistant', icon: Sparkles },
    {
      to: '/hotel/support',
      label: 'Support',
      icon: LifeBuoy,
      badge: badgeFor(counts, 'support'),
    },
  ]

  return <DashboardLayout title="Hotel Console" navLinks={navLinks} />
}
