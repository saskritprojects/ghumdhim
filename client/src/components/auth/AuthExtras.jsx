import { useState } from 'react'
import { useGoogleLogin } from '@react-oauth/google'
import { Link } from 'react-router-dom'
import GoogleIcon from './GoogleIcon'
import Button from '../ui/Button'
import {
  detectAdBlocker,
  isGoogleAuthUnavailable,
} from '../../utils/detectAdBlocker'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'

export default function AuthExtras({
  dividerText = 'or continue with',
  onSuccess,
  onError,
  remember = true,
  /** Optional signup intent: role, phone, businessName (and validate before Google). */
  signupMeta,
  /** Return false / error string to block Google until form fields are ready. */
  beforeGoogle,
}) {
  const { loginWithGoogle } = useAuth()
  const toast = useToast()
  const [loading, setLoading] = useState(false)

  const googleLogin = useGoogleLogin({
    scope: 'openid email profile',
    onSuccess: async (tokenResponse) => {
      setLoading(true)
      try {
        const data = await loginWithGoogle({
          accessToken: tokenResponse.access_token,
          remember,
          role: signupMeta?.role,
          phone: signupMeta?.phone,
          businessName: signupMeta?.businessName,
        })
        toast.success(
          data.linked
            ? 'Google linked to your existing account'
            : 'Signed in with Google'
        )
        onSuccess?.(data.user, data)
      } catch (error) {
        const raw = error.message || 'Google sign-in failed'
        const message =
          error.code === 'ROLE_CONFLICT' || error.code === 'EMAIL_EXISTS'
            ? raw
            : /unexpected|JSON|token/i.test(raw)
              ? 'Could not finish Google sign-in. Please try again.'
              : raw
        toast.error(message)
        onError?.(message, error)
        if (await detectAdBlocker()) {
          toast.info('An ad blocker may be blocking Google sign-in')
        }
      } finally {
        setLoading(false)
      }
    },
    onError: async () => {
      const message = 'Google sign-in was cancelled or failed'
      toast.error(message)
      onError?.(message)
      if (await detectAdBlocker()) {
        toast.info('An ad blocker may be blocking Google sign-in')
      }
    },
  })

  const handleGoogleClick = async () => {
    if (typeof beforeGoogle === 'function') {
      const result = beforeGoogle()
      if (result === false) return
      if (typeof result === 'string') {
        toast.error(result)
        return
      }
    }
    // Fast path: if GSI never loaded, ad blockers are a common cause.
    if (isGoogleAuthUnavailable() && (await detectAdBlocker())) {
      toast.error('Ad blocker is blocking Google sign-in')
      return
    }
    googleLogin()
  }

  return (
    <>
      <div className="my-gd-3 flex items-center gap-gd-3">
        <span className="h-px flex-1 bg-line" />
        <span className="gd-caption text-muted">{dividerText}</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <Button
        type="button"
        variant="ghost"
        className="h-11 w-full"
        disabled={loading}
        onClick={handleGoogleClick}
      >
        <GoogleIcon className="h-4 w-4" />
        {loading ? 'Connecting...' : 'Continue with Google'}
      </Button>
    </>
  )
}

export function AuthTermsLink({ children, to = '/terms' }) {
  return (
    <Link to={to} className="font-semibold text-brand hover:text-brand-dark">
      {children}
    </Link>
  )
}
