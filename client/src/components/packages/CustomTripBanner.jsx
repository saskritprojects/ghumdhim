import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function CustomTripBanner() {
  return (
    <div className="gd-pkg-custom">
      <div>
        <h2>Need a trip that doesn&apos;t exist yet?</h2>
        <p>
          Tell us your dates, pace, and must-sees — we&apos;ll shape a custom
          Nepal itinerary around you.
        </p>
      </div>
      <Link to="/plan">
        Plan a custom trip
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  )
}
