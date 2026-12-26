import { useEffect, useState } from 'react'
import { RotateCw } from 'lucide-react'
import logo from '../assets/ghumdhimlogo.png'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'

const START_SECONDS = 3

export default function LoggingOutPage() {
  const { logout } = useAuth()
  const { t, tNumber } = useLanguage()
  const [seconds, setSeconds] = useState(START_SECONDS)
  const remaining = Math.max(seconds, 1)

  useEffect(() => {
    logout()
  }, [logout])

  useEffect(() => {
    if (seconds <= 0) {
      window.location.replace('/login')
      return undefined
    }

    const timer = window.setTimeout(() => {
      setSeconds((prev) => prev - 1)
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [seconds])

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4 py-gd-10">
      <div className="w-full max-w-xl text-center">
        <div className="flex items-center justify-center gap-4">
          <img
            src={logo}
            alt="GhumDhim"
            className="h-16 w-16 rounded-full object-cover sm:h-20 sm:w-20"
          />
          <div className="text-left">
            <p className="text-lg font-semibold uppercase tracking-[0.12em] text-brand sm:text-xl">
              GhumDhim
            </p>
            <p className="gd-h2 text-ink">{t('Please wait', 'Please wait')}</p>
          </div>
        </div>

        <div className="mt-gd-6 flex items-center justify-center gap-3">
          <RotateCw className="h-8 w-8 animate-spin text-brand sm:h-9 sm:w-9" />
          <p className="gd-h4 text-muted">
            {t('Logging you out', 'Logging you out')}
          </p>
        </div>

        <p className="mt-gd-6 text-[72px] font-semibold leading-none text-brand sm:text-[88px]">
          {tNumber(remaining)}
        </p>

        <p className="gd-body mt-gd-4 text-muted sm:gd-h4">
          {t('Redirecting to login page', 'Redirecting to login page')} (
          {tNumber(remaining)})
        </p>
      </div>
    </div>
  )
}
