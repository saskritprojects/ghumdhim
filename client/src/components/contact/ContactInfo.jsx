import { Phone, Mail, MessageCircle, MapPin } from 'lucide-react'
import {
  BRAND_CONTACT,
  brandMailto,
  brandTel,
  brandWhatsAppUrl,
} from '../../constants/brandContact'

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M14 8.5h2.2V5.6c-.4-.1-1.6-.2-3-.2-3 0-5 1.8-5 5.1V13H5.5v3.3H8.2V22h3.4v-5.7h2.8L15 13h-3.4v-2.2c0-1 .3-2.3 2.4-2.3z"
      />
    </svg>
  )
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M7.8 3h8.4A4.8 4.8 0 0 1 21 7.8v8.4A4.8 4.8 0 0 1 16.2 21H7.8A4.8 4.8 0 0 1 3 16.2V7.8A4.8 4.8 0 0 1 7.8 3zm0 1.8A3 3 0 0 0 4.8 7.8v8.4a3 3 0 0 0 3 3h8.4a3 3 0 0 0 3-3V7.8a3 3 0 0 0-3-3H7.8zM12 8.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2zm0 1.8A2 2 0 1 0 14 12a2 2 0 0 0-2-2zm4.7-3.35a1.05 1.05 0 1 1 0 2.1 1.05 1.05 0 0 1 0-2.1z"
      />
    </svg>
  )
}

const contacts = [
  ...(BRAND_CONTACT.phoneDisplay
    ? [
        {
          icon: Phone,
          title: 'Phone',
          primary: BRAND_CONTACT.phoneDisplay,
          secondary: 'Sunday – Friday, 9:00 AM – 6:00 PM NPT',
          href: brandTel(),
        },
      ]
    : []),
  {
    icon: Mail,
    title: 'Email',
    primary: BRAND_CONTACT.email,
    secondary: 'We reply within 24 hours',
    href: brandMailto(),
  },
  ...(BRAND_CONTACT.whatsappDigits
    ? [
        {
          icon: MessageCircle,
          title: 'WhatsApp',
          primary: BRAND_CONTACT.phoneDisplay,
          secondary: 'Chat with us on WhatsApp',
          href: brandWhatsAppUrl(),
        },
      ]
    : []),
  {
    icon: MapPin,
    title: 'Address',
    primary: BRAND_CONTACT.companyName,
    secondary: 'Lazimpat, Kathmandu, Nepal',
    href: 'https://maps.google.com/?q=Lazimpat+Kathmandu',
  },
]

const socials = [
  {
    icon: FacebookIcon,
    title: 'Facebook',
    href: BRAND_CONTACT.facebookUrl,
  },
  {
    icon: InstagramIcon,
    title: 'Instagram',
    href: BRAND_CONTACT.instagramUrl,
  },
]

export default function ContactInfo() {
  return (
    <aside className="gd-contact-card">
      <header className="gd-contact-card-head">
        <p className="gd-contact-kicker">Get in touch</p>
        <h2>Contact Information</h2>
        <p>
          Reach us anytime — we&apos;re happy to help with bookings, itineraries
          and travel questions.
        </p>
      </header>

      <div className="gd-contact-rows">
        {contacts.map(({ icon: Icon, title, primary, secondary, href }) => (
          <a
            key={title}
            href={href}
            target={href.startsWith('http') ? '_blank' : undefined}
            rel={href.startsWith('http') ? 'noreferrer' : undefined}
            className="gd-contact-row"
          >
            <span className="gd-contact-row-icon">
              <Icon className="gd-contact-row-glyph" />
            </span>
            <span>
              <small>{title}</small>
              <strong>{primary}</strong>
              <em>{secondary}</em>
            </span>
          </a>
        ))}
        <div className="gd-contact-social-pair">
          {socials.map(({ icon: Icon, title, href }) => (
            <a
              key={title}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="gd-contact-row gd-contact-social-half"
            >
              <span className="gd-contact-row-icon">
                <Icon className="gd-contact-row-glyph" />
              </span>
              <span>
                <small>{title}</small>
                <strong>GhumDhim</strong>
              </span>
            </a>
          ))}
        </div>
      </div>
    </aside>
  )
}
