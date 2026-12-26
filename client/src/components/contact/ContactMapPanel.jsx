import { Clock, MapPin } from 'lucide-react'

export default function ContactMapPanel() {
  return (
    <aside className="gd-contact-card">
      <header className="gd-contact-card-head">
        <p className="gd-contact-kicker">Office</p>
        <h2>Find Us</h2>
        <p>Visit our office in Lazimpat, Kathmandu.</p>
      </header>

      <div className="gd-contact-map">
        <iframe
          title="GhumDhim office location"
          src="https://maps.google.com/maps?q=Lazimpat%20Kathmandu&t=&z=14&ie=UTF8&iwloc=&output=embed"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>

      <div className="gd-contact-hours">
        <span className="gd-contact-row-icon">
          <Clock className="h-4 w-4" />
        </span>
        <div>
          <h3>Office Hours</h3>
          <dl>
            <div>
              <dt>Sunday – Friday</dt>
              <dd>9:00 AM – 6:00 PM</dd>
            </div>
            <div>
              <dt>Saturday</dt>
              <dd>10:00 AM – 2:00 PM</dd>
            </div>
          </dl>
        </div>
      </div>

      <a
        className="gd-contact-map-link"
        href="https://maps.google.com/?q=Lazimpat+Kathmandu"
        target="_blank"
        rel="noreferrer"
      >
        <MapPin className="h-3.5 w-3.5" />
        Open in Google Maps
      </a>
    </aside>
  )
}
