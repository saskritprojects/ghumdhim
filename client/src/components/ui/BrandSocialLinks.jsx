import { BRAND_CONTACT } from '../../constants/brandContact'

const VARIANTS = {
  footer: {
    wrap: 'gd-footer-social',
    link: 'gd-footer-social-link',
    icon: 'gd-footer-social-icon',
  },
  home: {
    wrap: 'gd-home-social',
    link: 'gd-home-social-link',
    icon: 'gd-home-social-icon',
  },
}

function FacebookIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M14 8.5h2.2V5.6c-.4-.1-1.6-.2-3-.2-3 0-5 1.8-5 5.1V13H5.5v3.3H8.2V22h3.4v-5.7h2.8L15 13h-3.4v-2.2c0-1 .3-2.3 2.4-2.3z"
      />
    </svg>
  )
}

function InstagramIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M7.8 3h8.4A4.8 4.8 0 0 1 21 7.8v8.4A4.8 4.8 0 0 1 16.2 21H7.8A4.8 4.8 0 0 1 3 16.2V7.8A4.8 4.8 0 0 1 7.8 3zm0 1.8A3 3 0 0 0 4.8 7.8v8.4a3 3 0 0 0 3 3h8.4a3 3 0 0 0 3-3V7.8a3 3 0 0 0-3-3H7.8zM12 8.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2zm0 1.8A2 2 0 1 0 14 12a2 2 0 0 0-2-2zm4.7-3.35a1.05 1.05 0 1 1 0 2.1 1.05 1.05 0 0 1 0-2.1z"
      />
    </svg>
  )
}

const LINKS = [
  {
    label: 'Facebook',
    href: BRAND_CONTACT.facebookUrl,
    icon: FacebookIcon,
  },
  {
    label: 'Instagram',
    href: BRAND_CONTACT.instagramUrl,
    icon: InstagramIcon,
  },
]

export default function BrandSocialLinks({ variant = 'home' }) {
  const styles = VARIANTS[variant] || VARIANTS.home

  return (
    <div className={styles.wrap}>
      {LINKS.filter((item) => item.href).map(({ label, href, icon: Icon }) => (
        <a
          key={label}
          className={styles.link}
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={label}
          title={label}
        >
          <Icon className={styles.icon} />
        </a>
      ))}
    </div>
  )
}
