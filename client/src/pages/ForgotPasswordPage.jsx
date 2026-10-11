import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, ShieldCheck, KeyRound } from 'lucide-react'
import AuthLayout from '../components/auth/AuthLayout'
import AuthField from '../components/auth/AuthField'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const features = [
  {
    icon: KeyRound,
    title: 'Secure Reset',
    description: 'We’ll email you a one-time link to reset your password.',
  },
  {
    icon: ShieldCheck,
    title: 'Account Safe',
    description: 'Your password never leaves GhumDhim in plain text.',
  },
  {
    icon: Mail,
    title: 'Check Inbox',
    description: 'Look for an email from GhumDhim within a few minutes.',
  },
]

export default function ForgotPasswordPage() {
  const { forgotPassword } = useAuth()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address')
      toast.error('Enter a valid email address')
      return
    }

    setLoading(true)
    setError('')
    try {
      const data = await forgotPassword(email.trim())
      setSent(true)
      toast.success(data.message || 'Reset instructions sent')
    } catch (err) {
      toast.error(err.message || 'Could not send reset email')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      headline="Forgot your"
      headlineAccent="password?"
      subtext="No worries — enter your email and we’ll send a reset link."
      features={features}
      switchLabel="Remembered it?"
      switchTo="/login"
      switchCta="Log In"
    >
      <div className="text-center">
        <h2 className="text-[1.5rem] font-bold leading-tight text-ink">
          Forgot Password
        </h2>
        <p className="gd-caption mt-1 text-muted">
          Enter the email linked to your GhumDhim account.
        </p>
      </div>

      {sent ? (
        <div className="mt-gd-6 rounded-gd-xl border border-line bg-surface/70 p-gd-5 text-center">
          <Mail className="mx-auto h-8 w-8 text-brand" />
          <p className="gd-h4 mt-gd-3 text-ink">Check your email</p>
          <p className="gd-body-sm mt-gd-2 text-muted">
            If an account exists for <strong>{email}</strong>, we sent password
            reset instructions. The link expires in 1 hour.
          </p>
          <Button to="/login" className="mt-gd-5 h-10 w-full">
            Back to Login
          </Button>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="gd-caption mt-gd-3 font-semibold text-brand"
          >
            Try another email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-gd-4 space-y-gd-3" noValidate>
          <AuthField
            id="forgot-email"
            label="Email Address"
            type="email"
            icon={Mail}
            autoComplete="email"
            placeholder="Enter your email address"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setError('')
            }}
            error={error}
          />
          <Button type="submit" className="h-10 w-full" disabled={loading}>
            {loading ? 'Sending...' : 'Send Reset Link'}
          </Button>
        </form>
      )}

      <p className="gd-caption mt-gd-4 text-center text-muted">
        Don&apos;t have an account?{' '}
        <Link to="/signup" className="font-semibold text-brand">
          Sign Up
        </Link>
      </p>
    </AuthLayout>
  )
}
