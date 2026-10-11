import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, Eye, EyeOff, ShieldCheck, KeyRound, Mail } from 'lucide-react'
import AuthLayout from '../components/auth/AuthLayout'
import AuthField from '../components/auth/AuthField'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

const features = [
  {
    icon: KeyRound,
    title: 'Choose a new password',
    description: 'Use at least 8 characters with letters and numbers.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure update',
    description: 'Your reset link works once and expires in 1 hour.',
  },
  {
    icon: Mail,
    title: 'Then log in',
    description: 'After resetting, sign in with your new password.',
  },
]

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()
  const { resetPassword } = useAuth()
  const toast = useToast()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [errors, setErrors] = useState({})
  const [form, setForm] = useState({ password: '', confirmPassword: '' })

  const update = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const nextErrors = {}
    if (!token) nextErrors.token = 'Missing reset token'
    if (!form.password || form.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters'
    } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      nextErrors.password = 'Password must include letters and numbers'
    }
    if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match'
    }
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      toast.error(nextErrors.token || 'Please fix the highlighted fields')
      return
    }

    setLoading(true)
    try {
      const data = await resetPassword({
        token,
        password: form.password,
      })
      setDone(true)
      toast.success(data.message || 'Password updated')
    } catch (err) {
      if (err.errors) setErrors(err.errors)
      toast.error(err.message || 'Could not reset password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      headline="Set a new"
      headlineAccent="password"
      subtext="Pick a strong password so you can get back to planning Nepal."
      features={features}
      switchLabel="Ready to sign in?"
      switchTo="/login"
      switchCta="Log In"
    >
      <div className="text-center">
        <h2 className="text-[1.5rem] font-bold leading-tight text-ink">
          Reset Password
        </h2>
        <p className="gd-caption mt-1 text-muted">
          Enter and confirm your new password below.
        </p>
      </div>

      {!token ? (
        <div className="mt-gd-6 rounded-gd-xl border border-line bg-surface/70 p-gd-5 text-center">
          <p className="gd-h4 text-ink">Invalid reset link</p>
          <p className="gd-body-sm mt-gd-2 text-muted">
            This page needs a valid token from your email. Request a new reset
            link to continue.
          </p>
          <Button to="/forgot-password" className="mt-gd-5 h-10 w-full">
            Request New Link
          </Button>
        </div>
      ) : done ? (
        <div className="mt-gd-6 rounded-gd-xl border border-line bg-surface/70 p-gd-5 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-brand" />
          <p className="gd-h4 mt-gd-3 text-ink">Password updated</p>
          <p className="gd-body-sm mt-gd-2 text-muted">
            You can now log in with your new password.
          </p>
          <Button
            type="button"
            className="mt-gd-5 h-10 w-full"
            onClick={() => navigate('/login')}
          >
            Go to Login
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-gd-4 space-y-gd-3" noValidate>
          <AuthField
            id="reset-password"
            label="New Password"
            type={showPassword ? 'text' : 'password'}
            icon={Lock}
            autoComplete="new-password"
            placeholder="New password"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
            rightSlot={
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="rounded-gd-md p-1.5 text-muted hover:text-ink"
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            }
          />
          <AuthField
            id="reset-confirm"
            label="Confirm Password"
            type={showConfirm ? 'text' : 'password'}
            icon={Lock}
            autoComplete="new-password"
            placeholder="Confirm password"
            value={form.confirmPassword}
            onChange={update('confirmPassword')}
            error={errors.confirmPassword}
            rightSlot={
              <button
                type="button"
                aria-label={showConfirm ? 'Hide password' : 'Show password'}
                className="rounded-gd-md p-1.5 text-muted hover:text-ink"
                onClick={() => setShowConfirm((v) => !v)}
              >
                {showConfirm ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            }
          />
          <Button type="submit" className="h-10 w-full" disabled={loading}>
            {loading ? 'Updating...' : 'Update Password'}
          </Button>
        </form>
      )}

      <p className="gd-caption mt-gd-4 text-center text-muted">
        Link expired?{' '}
        <Link to="/forgot-password" className="font-semibold text-brand">
          Request a new one
        </Link>
      </p>
    </AuthLayout>
  )
}
