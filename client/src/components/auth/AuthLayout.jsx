import { Link } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import Navbar from '../layout/Navbar'
import Container from '../ui/Container'
import Button from '../ui/Button'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

export default function AuthLayout({
  children,
  headline,
  headlineAccent,
  accentScript = false,
  subtext,
  features = [],
  switchLabel,
  switchTo,
  switchCta,
}) {
  return (
    <GoogleOAuthProvider clientId={googleClientId || 'missing'}>
    <div className="flex min-h-screen flex-col bg-surface">
      <Navbar />

      <main className="flex flex-1 flex-col">
        <Container className="flex flex-1 flex-col py-gd-8 sm:py-gd-12 lg:py-gd-16">
          <div className="mx-auto grid w-full max-w-5xl flex-1 items-start gap-gd-8 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-gd-12">
            {/* Intro — text only, no photo */}
            <div className="max-w-md">
              <p className="gd-caption font-semibold uppercase tracking-[0.14em] text-brand">
                GhumDhim Account
              </p>
              <h1 className="gd-h1 mt-gd-3 text-ink">
                {headline}{' '}
                {headlineAccent && (
                  <span
                    className={
                      accentScript
                        ? 'font-script font-medium italic text-brand'
                        : 'text-brand'
                    }
                  >
                    {headlineAccent}
                  </span>
                )}
              </h1>
              {subtext && (
                <p className="gd-body-lg mt-gd-4 text-muted">{subtext}</p>
              )}

              {features.length > 0 && (
                <ul className="mt-gd-8 hidden space-y-gd-4 lg:block">
                  {features.map(({ icon: Icon, title, description }) => (
                    <li key={title} className="flex items-start gap-gd-3">
                      <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-gd-lg border border-line bg-panel text-brand shadow-sm">
                        <Icon className="h-5 w-5" strokeWidth={1.9} />
                      </span>
                      <div>
                        <p className="gd-label text-ink">{title}</p>
                        <p className="gd-body-sm mt-0.5 text-muted">
                          {description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Form card */}
            <div className="w-full">
              {(switchLabel || switchTo) && (
                <div className="mb-gd-4 flex flex-wrap items-center justify-end gap-gd-2">
                  {switchLabel && (
                    <p className="gd-caption text-muted">{switchLabel}</p>
                  )}
                  {switchTo && switchCta && (
                    <Button to={switchTo} variant="outline" size="sm">
                      {switchCta}
                    </Button>
                  )}
                </div>
              )}

              <div className="rounded-gd-2xl border border-line bg-panel p-gd-5 shadow-gd-card sm:p-gd-8">
                {children}
              </div>

              <p className="gd-caption mt-gd-5 text-center text-muted">
                Need help?{' '}
                <Link to="/contact" className="font-semibold text-brand hover:text-brand-dark">
                  Contact us
                </Link>
              </p>
            </div>
          </div>
        </Container>
      </main>
    </div>
    </GoogleOAuthProvider>
  )
}
