import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Mail } from 'lucide-react'
import Container from '../ui/Container'
import Button from '../ui/Button'
import { resolveApiUrl } from '../../utils/api'

/** Cartoon travel globe — Icons8 Clouds style */
const HERO_IMAGE =
  'https://img.icons8.com/clouds/500/around-the-globe.png'

export default function NewsletterBanner() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | done | error
  const [message, setMessage] = useState('')
  const [subscribedEmail, setSubscribedEmail] = useState('')
  const [unsubscribing, setUnsubscribing] = useState(false)

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem('ghumdhim_newsletter_email') || ''
      if (!stored) return
      setSubscribedEmail(stored)
      setStatus('done')
      setMessage('Thanks for subscribing!')
    } catch {
      // localStorage might be blocked; ignore.
    }
  }, [])

  const isValidEmail = useMemo(() => {
    if (!email.trim()) return false
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  }, [email])

  const submit = async (e) => {
    e.preventDefault()
    if (!isValidEmail || status === 'sending') return

    setStatus('sending')
    setMessage('')
    try {
      const res = await fetch(resolveApiUrl('/api/newsletter/subscribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Subscribe failed')

      try {
        window.localStorage.setItem('ghumdhim_newsletter_email', email.trim())
      } catch {
        // ignore localStorage failures
      }
      setSubscribedEmail(email.trim())
      setStatus('done')
      setMessage(data.message || 'Thanks for subscribing!')
    } catch (err) {
      setStatus('error')
      setMessage(err.message || 'Could not subscribe. Try again.')
    }
  }

  const unsubscribe = async () => {
    const targetEmail = subscribedEmail || email
    if (!targetEmail?.trim()) return

    setUnsubscribing(true)
    try {
      const res = await fetch(resolveApiUrl('/api/newsletter/unsubscribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Unsubscribe failed')

      try {
        window.localStorage.removeItem('ghumdhim_newsletter_email')
      } catch {
        // ignore localStorage failures
      }

      setSubscribedEmail('')
      setStatus('idle')
      setMessage('')
    } catch (err) {
      setStatus('error')
      setMessage(err.message || 'Could not unsubscribe. Try again.')
    } finally {
      setUnsubscribing(false)
    }
  }

  return (
    <section className="bg-surface py-6 sm:py-8">
      <Container wide>
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <div className="flex flex-col items-center gap-4 px-4 py-4 sm:flex-row sm:gap-5 sm:px-5 sm:py-4">
            <div className="flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-xl bg-[#f3f8f1] sm:h-[100px] sm:w-[100px]">
              <img
                src={HERO_IMAGE}
                alt=""
                width={88}
                height={88}
                className="h-[72px] w-[72px] object-contain sm:h-[84px] sm:w-[84px]"
                loading="lazy"
                decoding="async"
              />
            </div>

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-brand">
                <Mail className="h-3.5 w-3.5" />
                Newsletter
              </p>
              <h2 className="mt-0.5 text-[15px] font-bold tracking-tight text-ink sm:text-[16px]">
                Travel tips & Nepal deals
              </h2>
              <p className="mt-0.5 text-[12px] leading-snug text-muted">
                Short updates on destinations, stays, and guides — no spam.
              </p>
            </div>

            <div className="w-full min-w-0 sm:max-w-sm">
              {status === 'done' ? (
                <div className="flex flex-col gap-2 rounded-lg border border-line bg-[#fafaf8] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-2 text-left">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-ink">
                        You&apos;re subscribed
                      </p>
                      {subscribedEmail ? (
                        <p className="truncate text-[11px] text-muted">
                          {subscribedEmail}
                        </p>
                      ) : (
                        <p className="text-[11px] text-muted">
                          {message || 'Check your inbox.'}
                        </p>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-8 shrink-0 px-3 text-[12px]"
                    disabled={unsubscribing}
                    onClick={unsubscribe}
                  >
                    {unsubscribing ? '…' : 'Unsubscribe'}
                  </Button>
                </div>
              ) : (
                <form
                  className="flex flex-col gap-2 sm:flex-row sm:items-center"
                  onSubmit={submit}
                >
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email"
                    className="h-9 w-full flex-1 rounded-lg border border-line bg-white px-3 text-[13px] text-ink outline-none transition placeholder:text-muted focus:border-brand"
                    aria-invalid={status === 'error'}
                  />
                  <Button
                    type="submit"
                    className="h-9 shrink-0 px-4 text-[13px]"
                    disabled={!isValidEmail || status === 'sending'}
                  >
                    {status === 'sending' ? '…' : 'Subscribe'}
                  </Button>
                </form>
              )}

              {status === 'error' && message ? (
                <p className="mt-1.5 text-center text-[11px] font-semibold text-red-500 sm:text-left">
                  {message}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
