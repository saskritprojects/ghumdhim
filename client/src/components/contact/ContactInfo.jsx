import { Phone, Mail, MessageCircle, MapPin } from 'lucide-react'
import {
  BRAND_CONTACT,
  brandMailto,
  brandTel,
  brandWhatsAppUrl,
} from '../../constants/brandContact'

const contacts = [
  {
    icon: Phone,
    title: 'Phone',
    primary: BRAND_CONTACT.phoneDisplay,
    secondary: '9:00 AM – 6:00 PM NPT',
    href: brandTel(),
  },
  {
    icon: Mail,
    title: 'Email',
    primary: BRAND_CONTACT.email,
    secondary: 'We reply within 24 hours',
    href: brandMailto(),
  },
  {
    icon: MessageCircle,
    title: 'WhatsApp',
    primary: BRAND_CONTACT.phoneDisplay,
    secondary: 'Chat with us on WhatsApp',
    href: brandWhatsAppUrl(),
  },
  {
    icon: MapPin,
    title: 'Address',
    primary: BRAND_CONTACT.companyName,
    secondary: BRAND_CONTACT.addressLine,
    href: 'https://maps.google.com/?q=Kathmandu+Nepal',
  },
]

export default function ContactInfo() {
  return (
    <div>
      <h2 className="gd-h3 text-ink">Contact Information</h2>
      <p className="gd-body-sm mt-gd-2 text-muted">
        Reach us anytime — we&apos;re happy to help with bookings, itineraries
        and travel questions.
      </p>

      <div className="mt-gd-6 space-y-gd-5">
        {contacts.map(({ icon: Icon, title, primary, secondary, href }) => (
          <a
            key={title}
            href={href}
            target={href.startsWith('http') ? '_blank' : undefined}
            rel={href.startsWith('http') ? 'noreferrer' : undefined}
            className="flex items-start gap-gd-3 transition hover:opacity-80"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon className="h-4 w-4" />
            </span>
            <div>
              <p className="gd-caption font-bold uppercase tracking-wide text-muted">
                {title}
              </p>
              <p className="gd-body-sm font-semibold text-ink">{primary}</p>
              <p className="gd-caption text-muted">{secondary}</p>
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}
