import { Link } from 'react-router-dom'
import {
  CalendarCheck,
  CreditCard,
  SlidersHorizontal,
  Ban,
} from 'lucide-react'
import Container from '../ui/Container'

const faqs = [
  {
    icon: CalendarCheck,
    question: 'How can I book a trip?',
    answer:
      'Browse destinations, packages or activities, then select and confirm your booking online.',
  },
  {
    icon: CreditCard,
    question: 'What payment methods do you accept?',
    answer:
      'Bookings are paid securely online with Khalti. Your invoice and refund status stay available in My Bookings.',
  },
  {
    icon: SlidersHorizontal,
    question: 'Can I customize my itinerary?',
    answer:
      'Yes — our travel experts can tailor destinations, pace and budget for you.',
  },
  {
    icon: Ban,
    question: 'What is your cancellation policy?',
    answer:
      'Policies vary by booking type. Check details on each hotel, package or activity.',
  },
]

export default function ContactFAQ() {
  return (
    <section className="border-t border-line bg-bg py-gd-10 sm:py-gd-12">
      <Container wide>
        <div className="mb-gd-6 flex items-end justify-between gap-gd-4">
          <h2 className="gd-h3 text-ink">Frequently Asked Questions</h2>
          <Link
            to="/contact#contact-tickets"
            className="gd-body-sm shrink-0 font-semibold text-brand"
          >
            View All FAQs →
          </Link>
        </div>

        <div className="grid gap-gd-4 sm:grid-cols-2 lg:grid-cols-4">
          {faqs.map(({ icon: Icon, question, answer }) => (
            <div
              key={question}
              className="rounded-gd-xl border border-line bg-surface/40 p-gd-5 transition hover:border-brand/40"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon className="h-4 w-4" />
              </span>
              <h3 className="gd-h4 mt-gd-3 text-ink">{question}</h3>
              <p className="gd-caption mt-gd-2 text-muted">{answer}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
