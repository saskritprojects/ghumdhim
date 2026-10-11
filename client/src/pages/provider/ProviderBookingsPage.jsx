import { ProviderBookingsView } from '../../components/dashboard/ProviderShared'

export default function ProviderBookingsPage() {
  return (
    <ProviderBookingsView
      title="Activity bookings"
      endpoint="/api/provider/bookings"
      actions={['accept', 'reject', 'reschedule']}
    />
  )
}
