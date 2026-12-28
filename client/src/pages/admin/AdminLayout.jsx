import { useMemo } from 'react'
import DashboardLayout from '../../components/dashboard/DashboardLayout'
import useSidebarCounts, { badgeFor } from '../../hooks/useSidebarCounts'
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
  ListChecks,
} from 'lucide-react'

const BASE_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  {
    to: '/admin/verifications',
    label: 'Verifications',
    icon: BadgeCheck,
    badgeKey: 'verifications',
  },
  {
    to: '/admin/listings',
    label: 'Listings',
    icon: ListChecks,
    badgeKey: 'listings',
  },
  {
    to: '/admin/hotel-offers',
    label: 'Hotel offers',
    icon: BadgePercent,
    badgeKey: 'hotelOffers',
  },
  {
    to: '/admin/bookings',
    label: 'Bookings',
    icon: BookOpen,
    badgeKey: 'bookings',
  },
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
  const counts = useSidebarCounts()

  const navLinks = useMemo(
    () =>
      BASE_LINKS.map((link) => ({
        ...link,
        badge: link.badgeKey ? badgeFor(counts, link.badgeKey) : 0,
      })),
    [counts]
  )

  return (
    <DashboardLayout
      title="Admin Console"
      navLinks={navLinks}
      headerMode="admin"
    />
  )
}
