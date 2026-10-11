import { PolicyForm } from '../../components/dashboard/ProviderShared'

export default function HotelPolicyPage() {
  return <PolicyForm endpoint="/api/hotel/policy" title="Hotel cancellation policy" />
}
