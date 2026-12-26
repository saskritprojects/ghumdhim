import DashboardLayout from '../../components/dashboard/DashboardLayout'
import {
  LayoutDashboard,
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

const navLinks = [
  { to: '/provider', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/provider/activities', label: 'Activities', icon: Mountain },
  { to: '/provider/packages', label: 'Packages', icon: Package },
  { to: '/provider/bookings', label: 'Bookings', icon: BookOpen },
  { to: '/provider/kyc', label: 'KYC Verify', icon: ShieldCheck },
  { to: '/provider/chat', label: 'Messages', icon: MessageSquare },
  { to: '/provider/policy', label: 'Policy', icon: FileText },
  { to: '/provider/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/provider/ai', label: 'AI Assistant', icon: Sparkles },
  { to: '/provider/support', label: 'Support', icon: LifeBuoy },
]

export default function ProviderLayout() {
  return <DashboardLayout title="Activity Console" navLinks={navLinks} />
}
