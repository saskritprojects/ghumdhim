import { ProviderBookingsView } from '../../components/dashboard/ProviderShared'

export default function HotelBookingsPage() {
  return (
    <ProviderBookingsView
      title="Hotel bookings"
      endpoint="/api/hotel/bookings"
      actions={['accept', 'reject', 'checkin', 'checkout', 'reschedule']}
    />
  )
}
