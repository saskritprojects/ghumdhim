import { Link } from 'react-router-dom'
import { Mail, Phone, MapPin } from 'lucide-react'
import logo from '../../assets/ghumdhimlogo.png'
import BrandWordmark from '../BrandWordmark'
import Container from '../ui/Container'
import LanguageSwitcher from '../ui/LanguageSwitcher'
import { useLanguage } from '../../context/LanguageContext'
import { BRAND_CONTACT, brandMailto, brandTel } from '../../constants/brandContact'
import BrandSocialLinks from '../ui/BrandSocialLinks'

const columns = [
  {
    title: 'Explore',
    links: [
      { to: '/destinations', label: 'Destinations' },
      { to: '/hotels', label: 'Hotels' },
      { to: '/guides', label: 'Guides' },
      { to: '/activities', label: 'Activities' },
      { to: '/packages', label: 'Packages' },
    ],
  },
  {
    title: 'Company',
    links: [
      { to: '/contact#about', label: 'About Us' },
      { to: '/contact', label: 'Contact Us' },
      { to: '/#how-it-works', label: 'How It Works' },
      { to: '/signup', label: 'Create Account' },
    ],
  },
  {
    title: 'Support',
    links: [
      { to: '/contact', label: 'Help Center' },
      { to: '/contact', label: 'Support Ticket' },
      { to: '/privacy', label: 'Privacy Policy' },
      { to: '/terms', label: 'Terms of Service' },
    ],
  },
]

export default function Footer() {
  const { t, toNepaliDigits, lang } = useLanguage()
  const year = lang === 'ne' ? toNepaliDigits(new Date().getFullYear()) : new Date().getFullYear()

  return (
    <footer className="border-t border-line bg-[#132033] text-white">
      <Container className="py-gd-6 sm:py-gd-8">
        <div className="grid gap-gd-6 md:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr] lg:gap-gd-8">
          <div>
            <Link to="/" className="inline-flex items-center gap-gd-2">
              <img
                src={logo}
                alt=""
                className="h-8 w-8 rounded-full bg-panel object-cover"
              />
              <div>
                <BrandWordmark size="sm" />
                <p className="text-[11px] text-white/60">
                  {t('Plan. Explore. Experience Nepal.', 'Plan. Explore. Experience Nepal.')}
                </p>
              </div>
            </Link>
            <p className="mt-gd-3 max-w-xs text-[13px] leading-snug text-white/65">
              {t('Smart Nepal travel companion for destinations, stays, guides and activities.', 'Smart Nepal travel companion for destinations, stays, guides and activities.')}
            </p>
            <div className="mt-gd-3 space-y-1 text-[13px] text-white/70">
              <a
                href={brandMailto()}
                className="flex items-center gap-1.5 transition hover:text-white"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-brand" />
                {BRAND_CONTACT.email}
              </a>
              {BRAND_CONTACT.phoneDisplay ? (
              <a
                href={brandTel()}
                className="flex items-center gap-1.5 transition hover:text-white"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-brand" />
                {BRAND_CONTACT.phoneDisplay}
              </a>
              ) : null}
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-brand" />
                {BRAND_CONTACT.addressLine}
              </p>
              <BrandSocialLinks variant="footer" />
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-[13px] font-bold tracking-wide text-white">
                {t(col.title, col.title)}
              </h3>
              <ul className="mt-gd-2 space-y-1.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="text-[13px] text-white/65 transition hover:text-white"
                    >
                      {t(link.label, link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-gd-5 flex flex-col gap-3 border-t border-white/10 pt-gd-4 text-[12px] text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} GhumDhim. {t('All rights reserved.', 'All rights reserved.')}</p>
          <div className="flex items-center gap-4">
            <p className="text-[11px] text-white/45 hidden md:block">
              {t('Smart Nepal Travel Planner — Final Year Project', 'Smart Nepal Travel Planner — Final Year Project')}
            </p>
            <LanguageSwitcher />
          </div>
        </div>
      </Container>
    </footer>
  )
}
