import { MessageCircle } from 'lucide-react'
import Container from '../ui/Container'
import { BRAND_CONTACT, brandWhatsAppUrl } from '../../constants/brandContact'

export default function ContactWhatsAppBar() {
  if (!BRAND_CONTACT.whatsappDigits) return null
  return (
    <section className="border-t border-brand/20 bg-brand-soft">
      <Container
        wide
        className="flex flex-col items-start justify-between gap-gd-4 py-gd-4 sm:flex-row sm:items-center"
      >
        <p className="gd-body-sm font-semibold text-ink">
          Need immediate help? Chat with our travel expert now on WhatsApp.
        </p>
        <a
          href={brandWhatsAppUrl()}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-gd-lg bg-panel px-4 text-[13px] font-bold text-brand shadow-sm transition hover:bg-brand hover:text-white"
        >
          <MessageCircle className="h-4 w-4" />
          Chat on WhatsApp
        </a>
      </Container>
    </section>
  )
}
