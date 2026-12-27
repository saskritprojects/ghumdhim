import DashboardLayout from '../../components/dashboard/DashboardLayout'
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  UserRound,
  ShieldCheck,
  FileText,
  MessageSquare,
  BarChart3,
  LifeBuoy,
  Sparkles,
  Megaphone,
} from 'lucide-react'
import useSidebarCounts, { badgeFor } from '../../hooks/useSidebarCounts'

export default function GuideLayout() {
  const counts = useSidebarCounts()

  const navLinks = [
    { to: '/guide', label: 'Overview', icon: LayoutDashboard, end: true },
    {
      to: '/guide/bookings',
      label: 'Bookings',
      icon: BookOpen,
      badge: badgeFor(counts, 'bookings'),
    },
    { to: '/guide/availability', label: 'Availability', icon: CalendarDays },
    { to: '/profile', label: 'My profile', icon: UserRound },
    {
      to: '/guide/kyc',
      label: 'KYC Verify',
      icon: ShieldCheck,
      badge: badgeFor(counts, 'kyc'),
    },
    { to: '/guide/policy', label: 'Policy', icon: FileText },
    {
      to: '/guide/chat',
      label: 'Messages',
      icon: MessageSquare,
      badge: badgeFor(counts, 'chat'),
    },
    { to: '/guide/analytics', label: 'Analytics', icon: BarChart3 },
    {
      to: '/guide/announcements',
      label: 'Announcements',
      icon: Megaphone,
      badge: badgeFor(counts, 'announcements'),
    },
    { to: '/guide/ai', label: 'AI Assistant', icon: Sparkles },
    {
      to: '/guide/support',
      label: 'Support',
      icon: LifeBuoy,
      badge: badgeFor(counts, 'support'),
    },
  ]

  return <DashboardLayout title="Guide Console" navLinks={navLinks} />
}
