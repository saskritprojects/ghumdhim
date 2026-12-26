import { useState } from 'react'
import {
  CalendarCheck,
  CreditCard,
  SlidersHorizontal,
  Ban,
  ChevronDown,
} from 'lucide-react'
import Container from '../ui/Container'

const featuredFaqs = [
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

const allFaqs = [
  ...featuredFaqs.map(({ question, answer }) => ({ question, answer })),
  {
    question: 'How do I plan a trip?',
    answer:
      'Open Plan Trip, choose travellers, travel style, dates, budget and interests. GhumDhim then suggests destinations, hotels, activities and packages for your trip.',
  },
  {
    question: 'Do I need an account to book?',
    answer:
      'Yes. Sign in as a tourist to request bookings, pay with Khalti, and keep invoices in My Bookings.',
  },
  {
    question: 'How do I open a support ticket?',
    answer:
      'Use Support Tickets on the Contact Us page or Help & Support Desk after login. You can attach images and follow replies in the ticket thread.',
  },
  {
    question: 'How can I track a support ticket?',
    answer:
      'Open the private ticket link from your email, or use the ticket number and the same email on the Support Tickets page.',
  },
  {
    question: 'Where can I see my bookings and invoices?',
    answer:
      'Tourists can open My Bookings to view request status, payment, invoices and refund updates.',
  },
  {
    question: 'How do providers get verified?',
    answer:
      'Hotel owners, guides and activity providers submit KYC documents. Admin reviews them before the listing can appear in public search.',
  },
  {
    question: 'Can I save places for later?',
    answer:
      'Yes. Tourists can add hotels, guides, activities and packages to the wishlist and open them later from the dashboard.',
  },
  {
    question: 'How do I contact GhumDhim?',
    answer:
      'Use the contact details and chat support on this page, send a support ticket, or email the address shown in Contact Information.',
  },
]

export default function ContactFAQ() {
  const [showAll, setShowAll] = useState(false)
  const [openQuestion, setOpenQuestion] = useState(allFaqs[0].question)

  const toggleAll = () => {
    setShowAll((prev) => {
      const next = !prev
      if (next) {
        window.requestAnimationFrame(() => {
          document.getElementById('faqs')?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          })
        })
      }
      return next
    })
  }

  return (
    <section id="faqs" className="gd-cfaq border-t border-line bg-bg py-gd-10 sm:py-gd-12">
      <Container wide>
        <div className="mb-gd-6 flex items-end justify-between gap-gd-4">
          <h2 className="gd-h3 text-ink">Frequently Asked Questions</h2>
          <button
            type="button"
            className="gd-cfaq-toggle"
            onClick={toggleAll}
            aria-expanded={showAll}
            aria-controls="gd-cfaq-all"
          >
            {showAll ? 'Show fewer FAQs' : 'View All FAQs →'}
          </button>
        </div>

        <div className="grid gap-gd-4 sm:grid-cols-2 lg:grid-cols-4">
          {featuredFaqs.map(({ icon: Icon, question, answer }) => (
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

        {showAll ? (
          <div id="gd-cfaq-all" className="gd-cfaq-all">
            <h3 className="gd-cfaq-all-title">All FAQs</h3>
            <div className="gd-cfaq-list">
              {allFaqs.map(({ question, answer }) => {
                const open = openQuestion === question
                return (
                  <article
                    key={question}
                    className={`gd-cfaq-item ${open ? 'is-open' : ''}`}
                  >
                    <button
                      type="button"
                      className="gd-cfaq-q"
                      aria-expanded={open}
                      onClick={() =>
                        setOpenQuestion((prev) =>
                          prev === question ? '' : question
                        )
                      }
                    >
                      <span>{question}</span>
                      <ChevronDown className="gd-cfaq-chevron h-4 w-4" />
                    </button>
                    {open ? <p className="gd-cfaq-a">{answer}</p> : null}
                  </article>
                )
              })}
            </div>
          </div>
        ) : null}
      </Container>
    </section>
  )
}
