import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import ContactHero from '../components/contact/ContactHero'
import ContactAboutSection from '../components/contact/ContactAboutSection'
import ContactInfo from '../components/contact/ContactInfo'
import ContactFormCard from '../components/contact/ContactFormCard'
import ContactMapPanel from '../components/contact/ContactMapPanel'
import ContactFAQ from '../components/contact/ContactFAQ'
import ContactWhatsAppBar from '../components/contact/ContactWhatsAppBar'

export default function ContactPage() {
  const { hash } = useLocation()

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return
    }
    const id = hash.replace('#', '')
    const el = document.getElementById(id)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [hash])

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main>
        <ContactHero />
        <ContactAboutSection />

        <section
          id="contact-tickets"
          className="scroll-mt-24 bg-surface py-gd-10 sm:py-gd-12"
        >
          <Container wide>
            <div className="grid gap-gd-8 lg:grid-cols-[0.9fr_1.15fr_0.95fr]">
              <ContactInfo />
              <ContactFormCard />
              <ContactMapPanel />
            </div>
          </Container>
        </section>

        <ContactFAQ />
        <ContactWhatsAppBar />
      </main>
    </div>
  )
}
