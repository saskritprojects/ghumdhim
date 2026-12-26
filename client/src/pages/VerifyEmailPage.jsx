import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  BadgeCheck,
  LoaderCircle,
  MailWarning,
  ShieldCheck,
  Mail,
  KeyRound,
} from 'lucide-react'
import AuthLayout from '../components/auth/AuthLayout'
import AuthField from '../components/auth/AuthField'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { dashboardPathForRole, isProviderRole, kycPathForRole } from '../utils/roles'

const features = [
  {
    icon: Mail,
    title: 'Check your inbox',
    description: 'We sent a verification link and a 6-digit code after signup.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure accounts',
    description: 'Email verification keeps traveler accounts protected.',
  },
  {
    icon: BadgeCheck,
    title: 'Then you’re in',
    description: 'Once verified, you can log in and start planning.',
  },
]

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const emailFromQuery = searchParams.get('email') || ''
  const navigate = useNavigate()
  const { verifyEmail, verifyEmailOtp, resendVerification } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState(token ? 'verifying' : 'idle')
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState(emailFromQuery)
  const [otp, setOtp] = useState('')
  const [otpBusy, setOtpBusy] = useState(false)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (!token) return undefined

    let cancelled = false
    async function run() {
      try {
        const data = await verifyEmail({ token })
        if (cancelled) return
        setStatus('success')
        setMessage(data.message || 'Email verified successfully')
        toast.success('Email verified — welcome to GhumDhim!')
        setTimeout(
          () =>
            navigate(
              isProviderRole(data.user?.role)
                ? kycPathForRole(data.user?.role)
                : dashboardPathForRole(data.user?.role)
            ),
          1200
        )
      } catch (err) {
        if (cancelled) return
        setStatus('error')
        setMessage(err.message || 'Verification failed')
        toast.error(err.message || 'Verification failed')
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [token, verifyEmail, navigate, toast])

  const handleResend = async (e) => {
    e.preventDefault()
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error('Enter the email you used to sign up')
      return
    }
    setResending(true)
    try {
      const data = await resendVerification(email.trim())
      toast.success(data.message || 'Verification email sent')
      setStatus('resent')
      setMessage(data.message)
    } catch (err) {
      toast.error(err.message || 'Could not resend email')
    } finally {
      setResending(false)
    }
  }

  const handleOtp = async (e) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error('Enter the email you used to sign up')
      return
    }
    if (!/^\d{6}$/.test(otp)) {
      toast.error('Enter the 6-digit code from your email')
      return
    }
    setOtpBusy(true)
    try {
      const data = await verifyEmailOtp({ email: email.trim(), otp })
      setStatus('success')
      setMessage(data.message || 'Email verified successfully')
      toast.success('Email verified — welcome to GhumDhim!')
      setTimeout(
        () =>
          navigate(
            isProviderRole(data.user?.role)
              ? kycPathForRole(data.user?.role)
              : dashboardPathForRole(data.user?.role)
          ),
        900
      )
    } catch (err) {
      toast.error(err.message || 'Verification failed')
    } finally {
      setOtpBusy(false)
    }
  }

  return (
    <AuthLayout
      headline="Verify your"
      headlineAccent="email"
      accentScript
      subtext="Confirm your email to activate your GhumDhim account."
      features={features}
      switchLabel="Already verified?"
      switchTo="/login"
      switchCta="Log In"
    >
      <div className="text-center">
        <h2 className="text-[1.5rem] font-bold leading-tight text-ink">
          Email Verification
        </h2>
        <p className="gd-caption mt-1 text-muted">
          Finish signup by verifying the email linked to your account.
        </p>
      </div>

      <div className="mt-gd-5 rounded-gd-xl border border-line bg-surface/70 p-gd-5 text-center">
        {status === 'verifying' && (
          <>
            <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-brand" />
            <p className="gd-h4 mt-gd-3 text-ink">Verifying your email...</p>
            <p className="gd-body-sm mt-gd-2 text-muted">
              Please wait a moment while we confirm your link.
            </p>
          </>
        )}

        {status === 'success' && (
          <>
            <BadgeCheck className="mx-auto h-8 w-8 text-brand" />
            <p className="gd-h4 mt-gd-3 text-ink">Email verified</p>
            <p className="gd-body-sm mt-gd-2 text-muted">{message}</p>
            <Button to="/" className="mt-gd-5 h-10 w-full">
              Continue to Home
            </Button>
          </>
        )}

        {(status === 'error' || status === 'idle' || status === 'resent') && (
          <>
            <MailWarning className="mx-auto h-8 w-8 text-brand" />
            <p className="gd-h4 mt-gd-3 text-ink">
              {status === 'resent' ? 'Email sent' : 'Verify your account'}
            </p>
            <p className="gd-body-sm mt-gd-2 text-muted">
              {message ||
                'Open the verification link or enter the 6-digit code from your email.'}
            </p>

            <form onSubmit={handleOtp} className="mt-gd-4 space-y-gd-3 text-left">
              <AuthField
                id="verify-email"
                label="Email Address"
                type="email"
                icon={Mail}
                autoComplete="email"
                placeholder="Email used at signup"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <AuthField
                id="verify-otp"
                label="Verification Code"
                type="text"
                icon={KeyRound}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit code"
                maxLength={6}
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
              />
              <Button type="submit" className="h-10 w-full" disabled={otpBusy}>
                {otpBusy ? 'Verifying...' : 'Verify Code'}
              </Button>
            </form>

            <form onSubmit={handleResend} className="mt-gd-3">
              <Button type="submit" className="h-10 w-full" disabled={resending}>
                {resending ? 'Sending...' : 'Send a New Code'}
              </Button>
            </form>
          </>
        )}
      </div>

      <p className="gd-caption mt-gd-4 text-center text-muted">
        Wrong account?{' '}
        <Link to="/signup" className="font-semibold text-brand">
          Sign up again
        </Link>
      </p>
    </AuthLayout>
  )
}
