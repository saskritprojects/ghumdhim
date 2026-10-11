import DashboardLayout from '../../components/dashboard/DashboardLayout'
import {
  LayoutDashboard,
  BookOpen,
  BedDouble,
  Building2,
  FileText,
  MessageSquare,
  BarChart3,
  LifeBuoy,
  BadgePercent,
  Sparkles,
} from 'lucide-react'

const navLinks = [
  { to: '/hotel', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/hotel/bookings', label: 'Bookings', icon: BookOpen },
  { to: '/hotel/rooms', label: 'Rooms', icon: BedDouble },
  { to: '/hotel/offers', label: 'Offers', icon: BadgePercent },
  { to: '/hotel/profile', label: 'Hotel profile', icon: Building2 },
  { to: '/hotel/policy', label: 'Policy', icon: FileText },
  { to: '/hotel/chat', label: 'Messages', icon: MessageSquare },
  { to: '/hotel/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/hotel/ai', label: 'AI Assistant', icon: Sparkles },
  { to: '/hotel/support', label: 'Support', icon: LifeBuoy },
]

export default function HotelLayout() {
  return <DashboardLayout title="Hotel" navLinks={navLinks} />
}
