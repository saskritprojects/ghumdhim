import DashboardLayout from '../../components/dashboard/DashboardLayout'
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  UserRound,
  FileText,
  MessageSquare,
  BarChart3,
  LifeBuoy,
  Sparkles,
} from 'lucide-react'

const navLinks = [
  { to: '/guide', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/guide/bookings', label: 'Bookings', icon: BookOpen },
  { to: '/guide/availability', label: 'Availability', icon: CalendarDays },
  { to: '/profile', label: 'My profile', icon: UserRound },
  { to: '/guide/policy', label: 'Policy', icon: FileText },
  { to: '/guide/chat', label: 'Messages', icon: MessageSquare },
  { to: '/guide/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/guide/ai', label: 'AI Assistant', icon: Sparkles },
  { to: '/guide/support', label: 'Support', icon: LifeBuoy },
]

export default function GuideLayout() {
  return <DashboardLayout title="Guide" navLinks={navLinks} />
}
