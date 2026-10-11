import { Clock } from 'lucide-react'

export default function ContactMapPanel() {
  return (
    <div className="space-y-gd-4">
      <div>
        <h2 className="gd-h3 text-ink">Find Us</h2>
        <p className="gd-body-sm mt-gd-2 text-muted">
          Visit our office in Lazimpat, Kathmandu.
        </p>
      </div>

      <div className="overflow-hidden rounded-gd-xl border border-line">
        <iframe
          title="GhumDhim office location"
          src="https://maps.google.com/maps?q=Lazimpat%20Kathmandu&t=&z=14&ie=UTF8&iwloc=&output=embed"
          className="h-56 w-full border-0 sm:h-64"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>

      <div className="rounded-gd-xl border border-line bg-white p-gd-5">
        <div className="flex items-start gap-gd-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Clock className="h-4 w-4" />
          </span>
          <div>
            <h3 className="gd-h4 text-ink">Office Hours</h3>
            <div className="mt-gd-3 space-y-2 gd-body-sm text-muted">
              <p className="flex justify-between gap-gd-4">
                <span className="font-semibold text-ink">Sunday – Friday</span>
                <span>9:00 AM – 6:00 PM</span>
              </p>
              <p className="flex justify-between gap-gd-4">
                <span className="font-semibold text-ink">Saturday</span>
                <span>10:00 AM – 2:00 PM</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
