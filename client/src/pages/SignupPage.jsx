import { useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  Route,
  Luggage,
  Building2,
  Compass,
  Mountain,
} from 'lucide-react'
import AuthLayout from '../components/auth/AuthLayout'
import AuthField from '../components/auth/AuthField'
import AuthExtras, { AuthTermsLink } from '../components/auth/AuthExtras'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { validateSignup, isValidEmail } from '../utils/validation'
import { dashboardPathForRole, isProviderRole, kycPathForRole } from '../utils/roles'

const ROLE_OPTIONS = [
  {
    value: 'tourist',
    label: 'Tourist',
    hint: 'Plan trips & book stays',
    icon: Luggage,
  },
  {
    value: 'hotel',
    label: 'Hotel Owner',
    hint: 'List rooms & bookings',
    icon: Building2,
  },
  {
    value: 'guide',
    label: 'Tour Guide',
    hint: 'Offer guided tours',
    icon: Compass,
  },
  {
    value: 'activity',
    label: 'Activity Provider',
    hint: 'Run experiences',
    icon: Mountain,
  },
]

const features = [
  {
    icon: MapPin,
    title: 'Explore Places',
    description: 'Discover breathtaking destinations across Nepal.',
  },
  {
    icon: Route,
    title: 'Plan Smart',
    description: 'Create personalized itineraries in minutes.',
  },
  {
    icon: Luggage,
    title: 'Travel Hassle-Free',
    description: 'Book, manage and enjoy your trips seamlessly.',
  },
]

export default function SignupPage() {
  const navigate = useNavigate()
  const { register, checkEmail } = useAuth()
  const toast = useToast()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: '',
    businessName: '',
  })

  const [checkingEmail, setCheckingEmail] = useState(false)

  const selectRole = (role) => {
    setForm((prev) => ({ ...prev, role }))
    setErrors((prev) => ({
      ...prev,
      role: undefined,
      businessName: undefined,
    }))
  }

  const changeRole = () => {
    setForm((prev) => ({ ...prev, role: '', businessName: '' }))
    setErrors((prev) => ({
      ...prev,
      role: undefined,
      businessName: undefined,
      email: undefined,
    }))
  }

  const update = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  const handleEmailBlur = useCallback(async () => {
    const email = form.email.trim()
    if (!isValidEmail(email)) return

    setCheckingEmail(true)
    try {
      const data = await checkEmail(email, 'signup', form.role)
      if (data.exists && data.message) {
        setErrors((prev) => ({
          ...prev,
          email: data.message,
        }))
      }
    } catch {
      /* ignore blur check failures */
    } finally {
      setCheckingEmail(false)
    }
  }, [checkEmail, form.email, form.role])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const result = validateSignup(form, agreed)
    if (!result.valid) {
      setErrors(result.errors)
      toast.error(result.errors.agreed || 'Please fix the highlighted fields')
      return
    }

    if (isValidEmail(form.email.trim())) {
      try {
        const availability = await checkEmail(
          form.email.trim(),
          'signup',
          form.role
        )
        if (
          availability.exists &&
          (availability.code === 'EMAIL_EXISTS' ||
            availability.code === 'ROLE_CONFLICT' ||
            (availability.isEmailVerified && availability.hasPassword))
        ) {
          const message =
            availability.message ||
            'This email is already registered. Please log in instead.'
          setErrors((prev) => ({
            ...prev,
            email: message,
          }))
          toast.error(message)
          return
        }
      } catch {
        /* continue with signup attempt */
      }
    }

    setLoading(true)
    try {
      const data = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        businessName: form.businessName.trim(),
        remember: true,
      })
      if (data.requiresVerification) {
        toast.success(data.message || 'Check your email to verify your account')
        navigate(
          `/verify-email?email=${encodeURIComponent(form.email.trim().toLowerCase())}`
        )
        return
      }
      toast.success(data.message || 'Account created successfully')
      const createdRole = data.user?.role || form.role
      navigate(
        isProviderRole(createdRole)
          ? kycPathForRole(createdRole)
          : dashboardPathForRole(createdRole)
      )
    } catch (err) {
      if (err.errors) setErrors(err.errors)
      else if (err.code === 'EMAIL_EXISTS' || err.code === 'ROLE_CONFLICT') {
        setErrors({
          email:
            err.message ||
            'An account with this email already exists. Please log in instead.',
        })
      }
      toast.error(err.message || 'Signup failed')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleBefore = () => {
    const nextErrors = {}
    if (!agreed) {
      nextErrors.agreed = 'Please agree to the Terms & Privacy Policy'
    }
    if (Object.keys(nextErrors).length) {
      setErrors((prev) => ({ ...prev, ...nextErrors }))
      return nextErrors.agreed
    }
    return true
  }

  return (
    <AuthLayout
      headline="Your journey begins with"
      headlineAccent="GhumDhim"
      accentScript
      subtext="Create an account and start exploring Nepal with ease."
      features={features}
      switchLabel="Already have an account?"
      switchTo="/login"
      switchCta="Log In"
    >
      {!form.role ? (
        <div>
          <h2 className="gd-h3 text-ink">Create your account</h2>
          <p className="gd-body-sm mt-1.5 text-muted">
            Join GhumDhim and start planning your next adventure.
          </p>
        </div>
      ) : null}

      {!form.role ? (
        <section className="gd-signup-step gd-signup-role-step">
          <div className="gd-signup-step-head">
            <span>Step 1 of 2</span>
            <h3>I am signing up as</h3>
            <p>Choose the account that best describes you.</p>
          </div>
          <div
            className="gd-signup-roles"
            role="radiogroup"
            aria-label="Account type"
          >
            {ROLE_OPTIONS.map((opt) => {
              const Icon = opt.icon
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked="false"
                  className="gd-signup-role"
                  onClick={() => selectRole(opt.value)}
                >
                  <span className="gd-signup-role-icon">
                    <Icon className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <span className="gd-signup-role-copy">
                    <strong>{opt.label}</strong>
                    <small>{opt.hint}</small>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ) : (
        <div className="gd-signup-form-reveal">
          <div className="gd-signup-form-head">
            <button type="button" onClick={changeRole}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Change account type
            </button>
            <span>
              {ROLE_OPTIONS.find((option) => option.value === form.role)?.label}
            </span>
          </div>

      <form onSubmit={handleSubmit} className="mt-gd-4 space-y-gd-4" noValidate>
        <AuthField
          id="signup-name"
          label="Full Name"
          icon={User}
          autoComplete="name"
          placeholder="Your full name"
          value={form.name}
          onChange={update('name')}
          error={errors.name}
        />

        <AuthField
          id="signup-email"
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

        <div className="grid gap-gd-4 sm:grid-cols-2">
          <AuthField
            id="signup-password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            icon={Lock}
            autoComplete="new-password"
            placeholder="Create password"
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

          <AuthField
            id="signup-confirm"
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
                className="rounded-gd-md p-2 text-muted hover:bg-surface hover:text-ink"
                onClick={() => setShowConfirm((v) => !v)}
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            }
          />
        </div>

        <label className="flex items-start gap-gd-2 text-[13px] leading-snug text-ink">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked)
              setErrors((prev) => ({ ...prev, agreed: undefined }))
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-brand"
          />
          <span>
            I agree to the <AuthTermsLink>Terms & Conditions</AuthTermsLink> and{' '}
            <AuthTermsLink to="/privacy">Privacy Policy</AuthTermsLink>.
          </span>
        </label>
        {errors.agreed && (
          <p className="text-[12px] font-medium text-red-500">{errors.agreed}</p>
        )}

        <Button type="submit" className="h-11 w-full" disabled={loading}>
          {loading ? 'Creating account...' : 'Sign Up'}
        </Button>
      </form>

      <AuthExtras
        dividerText="or sign up with"
        signupMeta={{
          role: form.role,
        }}
        beforeGoogle={handleGoogleBefore}
        onSuccess={(user) =>
          navigate(
            isProviderRole(user?.role)
              ? kycPathForRole(user?.role)
              : dashboardPathForRole(user?.role)
          )
        }
        onError={(_message, error) => {
          if (error?.errors) {
            setErrors((prev) => ({ ...prev, ...error.errors }))
          } else if (
            error?.code === 'ROLE_CONFLICT' ||
            error?.code === 'EMAIL_EXISTS'
          ) {
            setErrors((prev) => ({
              ...prev,
              email: error.message || _message,
            }))
          }
        }}
      />

      {isProviderRole(form.role) ? (
        <p className="gd-caption mt-gd-3 text-center text-muted">
          Your provider account is created first. Complete KYC Verify with your
          citizenship and business document photos for admin review.
        </p>
      ) : null}
        </div>
      )}

      <p className="gd-caption mt-gd-4 text-center text-muted lg:hidden">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand">
          Log In
        </Link>
      </p>
    </AuthLayout>
  )
}
