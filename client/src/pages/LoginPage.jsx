import { useState, useCallback } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, MapPin, CalendarDays, Compass } from 'lucide-react'
import AuthLayout from '../components/auth/AuthLayout'
import AuthField from '../components/auth/AuthField'
import AuthExtras from '../components/auth/AuthExtras'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { validateLogin, isValidEmail } from '../utils/validation'
import { dashboardPathForRole } from '../utils/roles'
import { safeInternalPath } from '../context/AuthPromptContext'

const features = [
  {
    icon: MapPin,
    title: 'Discover Destinations',
    description: 'Find the best places across Nepal.',
  },
  {
    icon: CalendarDays,
    title: 'Plan Your Trip',
    description: 'Create personalized itineraries in minutes.',
  },
  {
    icon: Compass,
    title: 'Experience More',
    description: 'Book hotels, guides and activities with ease.',
  },
]

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { login, checkEmail } = useAuth()
  const toast = useToast()
  const nextPath = safeInternalPath(
    searchParams.get('next') || location.state?.from
  )
  const redirectAfterLogin = (role) =>
    nextPath || dashboardPathForRole(role)
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const [checkingEmail, setCheckingEmail] = useState(false)

  const update = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const handleEmailBlur = useCallback(async () => {
    const email = form.email.trim()
    if (!isValidEmail(email)) return

    setCheckingEmail(true)
    try {
      const data = await checkEmail(email, 'login')
      if (!data.exists) {
        setErrors((prev) => ({
          ...prev,
          email: 'No account found with this email. Please sign up first.',
        }))
      } else if (data.hasGoogle && !data.hasPassword) {
        setErrors((prev) => ({
          ...prev,
          email: 'This email uses Google sign-in. Continue with Google below.',
        }))
      } else if (!data.isEmailVerified) {
        setErrors((prev) => ({
          ...prev,
          email:
            'Email not verified yet. Check your inbox or open the verification page.',
        }))
      }
    } catch {
      /* ignore blur check failures */
    } finally {
      setCheckingEmail(false)
    }
  }, [checkEmail, form.email])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const result = validateLogin(form)
    if (!result.valid) {
      setErrors(result.errors)
      toast.error('Please fix the highlighted fields')
      return
    }

    setLoading(true)
    try {
      const data = await login({
        email: form.email.trim(),
        password: form.password,
        remember,
      })
      toast.success(data.message || 'Logged in successfully')
      navigate(redirectAfterLogin(data.user?.role), { replace: Boolean(nextPath) })
    } catch (err) {
      if (err.errors) setErrors(err.errors)
      else if (err.code === 'EMAIL_NOT_FOUND') {
        setErrors({ email: err.message })
      } else if (err.code === 'GOOGLE_ONLY') {
        setErrors({ email: err.message })
      } else if (err.code === 'INVALID_PASSWORD') {
        setErrors({ password: err.message })
      }
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        toast.error(err.message)
        navigate(
          `/verify-email?email=${encodeURIComponent(
            err.email || form.email.trim().toLowerCase()
          )}`
        )
        return
      }
      toast.error(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      headline="Explore the wonders of"
      headlineAccent="Nepal"
      subtext="Log in to continue planning destinations, hotels, guides and experiences."
      features={features}
      switchLabel="Don't have an account?"
      switchTo={nextPath ? `/signup?next=${encodeURIComponent(nextPath)}` : '/signup'}
      switchCta="Sign Up"
    >
      <div>
        <h2 className="gd-h3 text-ink">Welcome back</h2>
        <p className="gd-body-sm mt-1.5 text-muted">
          Sign in to your GhumDhim account to continue your journey.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-gd-6 space-y-gd-4" noValidate>
        <AuthField
          id="login-email"
          label="Email Address"
          type="email"
          icon={Mail}
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={update('email')}
          onBlur={handleEmailBlur}
          error={errors.email}
          hint={checkingEmail ? 'Checking email…' : undefined}
        />

        <AuthField
          id="login-password"
          label={
            <span className="flex items-center justify-between gap-3">
              <span className="gd-label text-ink">Password</span>
              <Link
                to="/forgot-password"
                className="text-[13px] font-semibold text-brand hover:text-brand-dark"
              >
                Forgot Password?
              </Link>
            </span>
          }
          type={showPassword ? 'text' : 'password'}
          icon={Lock}
          autoComplete="current-password"
          placeholder="Enter your password"
          value={form.password}
          onChange={update('password')}
          error={errors.password}
          rightSlot={
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="rounded-gd-md p-2 text-muted hover:bg-surface hover:text-ink"
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          }
        />

        <label className="flex items-center gap-gd-2 text-[14px] text-ink">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-line accent-brand"
          />
          Remember me
        </label>

        <Button type="submit" className="h-11 w-full" disabled={loading}>
          {loading ? 'Logging in...' : 'Log In'}
        </Button>
      </form>

      <AuthExtras
        dividerText="or continue with"
        remember={remember}
        onSuccess={(user) => navigate(redirectAfterLogin(user?.role), { replace: Boolean(nextPath) })}
      />
    </AuthLayout>
  )
}
