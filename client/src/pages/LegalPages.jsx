import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import Container from '../components/ui/Container'
import Section from '../components/ui/Section'
import { BRAND_CONTACT } from '../constants/brandContact'

const privacySections = [
  {
    title: 'Information we collect',
    body: 'When you create an account, plan a trip, or contact us, GhumDhim may store your name, email, booking details, and messages so we can provide travel planning and support services.',
  },
  {
    title: 'How we use your data',
    body: 'We use your information to manage bookings, personalize recommendations, send trip-related updates, and respond to support requests. We do not sell personal data to third parties.',
  },
  {
    title: 'Cookies & analytics',
    body: 'The site may use basic session storage and analytics to improve performance and usability. You can clear browser storage at any time.',
  },
  {
    title: 'Data retention',
    body: 'Account and booking records are kept while your account is active and as needed for legal, support, or audit purposes related to this academic project demo.',
  },
  {
    title: 'Contact',
    body: `For privacy questions, email ${BRAND_CONTACT.email} or use the contact form on our website.`,
  },
]

const termsSections = [
  {
    title: 'Using GhumDhim',
    body: 'GhumDhim helps tourists discover destinations, build itineraries, and request bookings with verified providers. You agree to provide accurate account information and use the platform lawfully.',
  },
  {
    title: 'Bookings & providers',
    body: 'Hotels, guides, and activity listings are managed by independent providers. Availability, pricing, and cancellation terms are shown on each listing and may change before confirmation.',
  },
  {
    title: 'Accounts & security',
    body: 'Keep your login credentials private. You are responsible for activity under your account. Report unauthorized access through the support contact page.',
  },
  {
    title: 'Content & recommendations',
    body: 'Itinerary suggestions and AI assistant replies are planning aids only. Always verify weather, permits, and safety requirements before travel.',
  },
  {
    title: 'Limitation of liability',
    body: 'GhumDhim is provided as a Final Year Project demo platform. We are not liable for travel disruptions, provider cancellations, or losses beyond what is required for an academic software demonstration.',
  },
]

function LegalPage({ title, intro, sections }) {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main>
        <Section size="lg" className="bg-surface">
          <Container className="max-w-3xl">
            <p className="gd-caption font-semibold uppercase tracking-[0.14em] text-brand">
              Legal
            </p>
            <h1 className="gd-h1 mt-gd-2 text-ink">{title}</h1>
            <p className="gd-body mt-gd-4 text-muted">{intro}</p>
          </Container>
        </Section>

        <Section className="bg-bg">
          <Container className="max-w-3xl space-y-gd-8">
            {sections.map((section) => (
              <article key={section.title}>
                <h2 className="gd-h3 text-ink">{section.title}</h2>
                <p className="gd-body-sm mt-gd-2 text-muted">{section.body}</p>
              </article>
            ))}
            <p className="gd-caption text-muted">
              Last updated: {new Date().getFullYear()}
            </p>
          </Container>
        </Section>
      </main>
      <Footer />
    </div>
  )
}

export function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="This policy explains how GhumDhim handles personal information for tourists, providers, and visitors using our Nepal travel planning platform."
      sections={privacySections}
    />
  )
}

export function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="These terms describe acceptable use of GhumDhim, including planning tools, listings, bookings, and support features."
      sections={termsSections}
    />
  )
}
