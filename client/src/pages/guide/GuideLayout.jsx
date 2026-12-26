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

const navLinks = [
  { to: '/guide', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/guide/bookings', label: 'Bookings', icon: BookOpen },
  { to: '/guide/availability', label: 'Availability', icon: CalendarDays },
  { to: '/profile', label: 'My profile', icon: UserRound },
  { to: '/guide/kyc', label: 'KYC Verify', icon: ShieldCheck },
  { to: '/guide/policy', label: 'Policy', icon: FileText },
  { to: '/guide/chat', label: 'Messages', icon: MessageSquare },
  { to: '/guide/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/guide/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/guide/ai', label: 'AI Assistant', icon: Sparkles },
  { to: '/guide/support', label: 'Support', icon: LifeBuoy },
]

export default function GuideLayout() {
  return <DashboardLayout title="Guide Console" navLinks={navLinks} />
}
