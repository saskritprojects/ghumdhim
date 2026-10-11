import { ProviderBookingsView } from '../../components/dashboard/ProviderShared'

export default function GuideBookingsPage() {
  return (
    <ProviderBookingsView
      title="Guide bookings"
      endpoint="/api/guide/bookings"
      actions={['accept', 'reject', 'checkout', 'reschedule']}
    />
  )
}
