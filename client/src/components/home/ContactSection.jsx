import { useState } from 'react'
import { Send, LoaderCircle } from 'lucide-react'
import Button from '../ui/Button'
import Select from '../ui/Select'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import { useToast } from '../../context/ToastContext'
import { useLanguage } from '../../context/LanguageContext'
import { resolveApiUrl } from '../../utils/api'
import { validateContact } from '../../utils/validation'
import { BRAND_CONTACT } from '../../constants/brandContact'
import BrandSocialLinks from '../ui/BrandSocialLinks'

const categories = [
  'General Inquiry',
  'Booking Support',
  'Partnership',
  'Technical Issue',
  'Feedback',
]

const initialForm = {
  name: '',
  email: '',
  subject: '',
  category: '',
  message: '',
}

export default function ContactSection() {
  const { t } = useLanguage()
  const toast = useToast()
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState({})
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const updateField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const fieldClass = (name) =>
    `gd-input ${errors[name] ? 'border-red-400 focus:border-red-500' : ''}`

  const handleSubmit = async (e) => {
    e.preventDefault()
    const result = validateContact(form)
    if (!result.valid) {
      setErrors(result.errors)
      toast.error('Please fill all required fields correctly')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(resolveApiUrl('/api/contact'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to send message')

      setSent(true)
      setForm(initialForm)
      setErrors({})
      toast.success('Message sent! Check your email for confirmation.')
    } catch (err) {
      toast.error(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Section id="contact" size="lg" className="bg-bg">
      <div className="grid gap-gd-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-gd-12">
        <Reveal>
          <p className="gd-caption font-semibold uppercase tracking-[0.14em] text-brand">
            {t('Contact Us', 'Contact Us')}
          </p>
          <h2 className="gd-h2 mt-gd-2 text-ink">
            {t('We’re here to help your journey', 'We’re here to help your journey')}
          </h2>
          <p className="gd-body mt-gd-3 text-muted">
            {t(
              'Questions about destinations, bookings or partnerships? Send us a message and our team will get back to you.',
              'Questions about destinations, bookings or partnerships? Send us a message and our team will get back to you.'
            )}
          </p>

          <div className="mt-gd-8 space-y-gd-4 gd-body-sm">
            <div>
              <p className="gd-label text-ink">{t('Email', 'Email')}</p>
              <p className="text-muted">{BRAND_CONTACT.email}</p>
            </div>
            {BRAND_CONTACT.phoneDisplay ? (
            <div>
              <p className="gd-label text-ink">{t('Phone', 'Phone')}</p>
              <p className="text-muted">{BRAND_CONTACT.phoneDisplay}</p>
            </div>
            ) : null}
            <div>
              <p className="gd-label text-ink">{t('Location', 'Location')}</p>
              <p className="text-muted">{BRAND_CONTACT.addressLine}</p>
            </div>
            <BrandSocialLinks variant="home" />
          </div>
        </Reveal>

        <Reveal
          as="form"
          delay={100}
          onSubmit={handleSubmit}
          noValidate
          className="rounded-gd-2xl border border-line bg-surface/60 p-gd-5 sm:p-gd-6"
        >
          {sent ? (
            <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
              <p className="gd-h3 text-ink">{t('Message sent', 'Message sent')}</p>
              <p className="gd-body-sm mt-gd-2 max-w-sm text-muted">
                {t(
                  'Thanks for reaching out. A confirmation email has been sent to your inbox.',
                  'Thanks for reaching out. A confirmation email has been sent to your inbox.'
                )}
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="gd-body-sm mt-gd-5 font-semibold text-brand"
              >
                {t('Send another message', 'Send another message')}
              </button>
            </div>
          ) : (
            <div className="gd-form-grid sm:grid-cols-2">
              <label className="gd-field">
                <span className="gd-label text-ink">{t('Name', 'Name')}</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={updateField('name')}
                  className={fieldClass('name')}
                  placeholder={t('Your full name', 'Your full name')}
                />
                {errors.name && (
                  <p className="text-[11px] font-medium text-red-500">{errors.name}</p>
                )}
              </label>
              <label className="gd-field">
                <span className="gd-label text-ink">{t('Email', 'Email')}</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={updateField('email')}
                  className={fieldClass('email')}
                  placeholder="you@email.com"
                />
                {errors.email && (
                  <p className="text-[11px] font-medium text-red-500">{errors.email}</p>
                )}
              </label>
              <label className="gd-field">
                <span className="gd-label text-ink">{t('Subject', 'Subject')}</span>
                <input
                  type="text"
                  value={form.subject}
                  onChange={updateField('subject')}
                  className={fieldClass('subject')}
                  placeholder={t('How can we help?', 'How can we help?')}
                />
                {errors.subject && (
                  <p className="text-[11px] font-medium text-red-500">
                    {errors.subject}
                  </p>
                )}
              </label>
              <label className="gd-field">
                <span className="gd-label text-ink">{t('Category', 'Category')}</span>
                <Select
                  value={form.category}
                  onChange={updateField('category')}
                  placeholder={t('Select category', 'Select category')}
                >
                  <option value="" disabled>
                    {t('Select category', 'Select category')}
                  </option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {t(c, c)}
                    </option>
                  ))}
                </Select>
                {errors.category && (
                  <p className="text-[11px] font-medium text-red-500">
                    {errors.category}
                  </p>
                )}
              </label>
              <label className="gd-field sm:col-span-2">
                <span className="gd-label text-ink">{t('Message', 'Message')}</span>
                <textarea
                  rows={4}
                  value={form.message}
                  onChange={updateField('message')}
                  className={`gd-textarea ${errors.message ? 'border-red-400 focus:border-red-500' : ''}`}
                  placeholder={t('Tell us a little more...', 'Tell us a little more...')}
                />
                {errors.message && (
                  <p className="text-[11px] font-medium text-red-500">
                    {errors.message}
                  </p>
                )}
              </label>

              <Button
                type="submit"
                disabled={loading}
                className="sm:col-span-2"
              >
                {loading ? (
                  <>
                    {t('Sending', 'Sending')}
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  </>
                ) : (
                  <>
                    {t('Send Message', 'Send Message')}
                    <Send className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          )}
        </Reveal>
      </div>
    </Section>
  )
}
