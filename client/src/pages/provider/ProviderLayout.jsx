import DashboardLayout from '../../components/dashboard/DashboardLayout'
import {
  LayoutDashboard,
  BarChart3,
  Mountain,
  Package,
  BookOpen,
  ShieldCheck,
  FileText,
  MessageSquare,
  LifeBuoy,
  Sparkles,
  Megaphone,
} from 'lucide-react'
import useSidebarCounts, { badgeFor } from '../../hooks/useSidebarCounts'

export default function ProviderLayout() {
  const counts = useSidebarCounts()

  const navLinks = [
    { to: '/provider', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/provider/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/provider/activities', label: 'Activities', icon: Mountain },
    { to: '/provider/packages', label: 'Packages', icon: Package },
    {
      to: '/provider/bookings',
      label: 'Bookings',
      icon: BookOpen,
      badge: badgeFor(counts, 'bookings'),
    },
    {
      to: '/provider/kyc',
      label: 'KYC Verify',
      icon: ShieldCheck,
      badge: badgeFor(counts, 'kyc'),
    },
    {
      to: '/provider/chat',
      label: 'Messages',
      icon: MessageSquare,
      badge: badgeFor(counts, 'chat'),
    },
    { to: '/provider/policy', label: 'Policy', icon: FileText },
    {
      to: '/provider/announcements',
      label: 'Announcements',
      icon: Megaphone,
      badge: badgeFor(counts, 'announcements'),
    },
    { to: '/provider/ai', label: 'AI Assistant', icon: Sparkles },
    {
      to: '/provider/support',
      label: 'Support',
      icon: LifeBuoy,
      badge: badgeFor(counts, 'support'),
    },
  ]

  return <DashboardLayout title="Activity Console" navLinks={navLinks} />
}
