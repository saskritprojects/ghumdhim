import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { resolveApiUrl } from '../utils/api'

const AuthContext = createContext(null)
const STORAGE_KEY = 'ghumdhim_auth'

function readStoredAuth() {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : { token: null, user: null }
  } catch {
    return { token: null, user: null }
  }
}

function clearStoredAuth() {
  localStorage.removeItem(STORAGE_KEY)
  sessionStorage.removeItem(STORAGE_KEY)
}

async function readJsonResponse(res, fallbackMessage) {
  const text = await res.text()
  if (!text) {
    return {
      message: res.ok
        ? fallbackMessage
        : 'Server returned an empty response. Please try again.',
    }
  }
  try {
    return JSON.parse(text)
  } catch {
    // Vite proxy / HTML error pages often cause "Unexpected token..." toasts.
    const looksLikeHtml = /^\s*</.test(text)
    return {
      message: looksLikeHtml
        ? 'Could not reach the server. Wait a moment and try again.'
        : text.slice(0, 180) || fallbackMessage,
    }
  }
}

function authError(data, fallback, status) {
  const message =
    (typeof data?.message === 'string' && data.message) ||
    (typeof data?.error === 'string' && data.error) ||
    fallback
  const err = new Error(message)
  err.errors = data?.errors
  err.status = status
  err.code = data?.code
  err.email = data?.email
  err.existingRole = data?.existingRole
  return err
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredAuth().token)
  const [user, setUser] = useState(() => readStoredAuth().user)
  const [loading, setLoading] = useState(Boolean(readStoredAuth().token))
  const authEpoch = useRef(0)
  const loggingOutRef = useRef(false)

  const persist = useCallback((nextToken, nextUser, remember = true) => {
    if (nextToken && nextUser) {
      loggingOutRef.current = false
    }
    setToken(nextToken)
    setUser(nextUser)
    clearStoredAuth()
    if (nextToken && nextUser) {
      const payload = JSON.stringify({ token: nextToken, user: nextUser })
      if (remember) localStorage.setItem(STORAGE_KEY, payload)
      else sessionStorage.setItem(STORAGE_KEY, payload)
    }
  }, [])

  const login = useCallback(
    async ({ email, password, remember = true }) => {
      const res = await fetch(resolveApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await readJsonResponse(res, 'Login failed')
      if (!res.ok) throw authError(data, 'Login failed', res.status)
      persist(data.token, data.user, remember)
      return data
    },
    [persist]
  )

  const checkEmail = useCallback(async (email, intent = 'signup', role) => {
    const res = await fetch(resolveApiUrl('/api/auth/check-email'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: email.trim(),
        intent,
        ...(role ? { role } : {}),
      }),
    })
    const data = await readJsonResponse(res, 'Could not check email')
    if (!res.ok) throw authError(data, 'Could not check email', res.status)
    return data
  }, [])

  const register = useCallback(
    async ({
      name,
      email,
      phone,
      password,
      role = 'tourist',
      businessName,
      remember = true,
    }) => {
      const res = await fetch(resolveApiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
          role,
          businessName,
        }),
      })
      const data = await readJsonResponse(res, 'Signup failed')
      if (!res.ok) throw authError(data, 'Signup failed', res.status)
      // Email signup requires verification — do not auto-login unless linked Google
      if (data.token && data.user && !data.requiresVerification) {
        persist(data.token, data.user, remember)
      }
      return data
    },
    [persist]
  )

  const verifyEmail = useCallback(
    async ({ token, remember = true }) => {
      const res = await fetch(resolveApiUrl('/api/auth/verify-email'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      const data = await readJsonResponse(res, 'Verification failed')
      if (!res.ok) throw authError(data, 'Verification failed', res.status)
      persist(data.token, data.user, remember)
      return data
    },
    [persist]
  )

  const verifyEmailOtp = useCallback(
    async ({ email, otp, remember = true }) => {
      const res = await fetch(resolveApiUrl('/api/auth/verify-email-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      })
      const data = await readJsonResponse(res, 'Verification failed')
      if (!res.ok) throw authError(data, 'Verification failed', res.status)
      persist(data.token, data.user, remember)
      return data
    },
    [persist]
  )

  const resendVerification = useCallback(async (email) => {
    const res = await fetch(resolveApiUrl('/api/auth/resend-verification'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    const data = await readJsonResponse(res, 'Could not resend email')
    if (!res.ok) throw authError(data, 'Could not resend email', res.status)
    return data
  }, [])

  const forgotPassword = useCallback(async (email) => {
    const res = await fetch(resolveApiUrl('/api/auth/forgot-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    const data = await readJsonResponse(res, 'Could not send reset email')
    if (!res.ok) throw authError(data, 'Could not send reset email', res.status)
    return data
  }, [])

  const resetPassword = useCallback(async ({ token, password }) => {
    const res = await fetch(resolveApiUrl('/api/auth/reset-password'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    })
    const data = await readJsonResponse(res, 'Could not reset password')
    if (!res.ok) throw authError(data, 'Could not reset password', res.status)
    return data
  }, [])

  const loginWithGoogle = useCallback(
    async ({
      credential,
      accessToken,
      role,
      phone,
      businessName,
      remember = true,
    }) => {
      let res
      try {
        res = await fetch(resolveApiUrl('/api/auth/google'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            credential,
            accessToken,
            role,
            phone,
            businessName,
          }),
        })
      } catch {
        throw new Error(
          'Could not reach the server for Google sign-in. Please try again.'
        )
      }

      const data = await readJsonResponse(res, 'Google sign-in failed')
      if (!res.ok) {
        throw authError(data, 'Google sign-in failed', res.status)
      }
      if (!data?.token || !data?.user) {
        throw new Error('Google sign-in did not return a valid session.')
      }
      persist(data.token, data.user, remember)
      return data
    },
    [persist]
  )

  const beginLogout = useCallback(() => {
    loggingOutRef.current = true
    authEpoch.current += 1
    clearStoredAuth()
  }, [])

  const logout = useCallback(() => {
    loggingOutRef.current = true
    authEpoch.current += 1
    persist(null, null)
    setLoading(false)
  }, [persist])

  const refreshUser = useCallback(async () => {
    if (!token) return null
    const epoch = authEpoch.current
    const res = await fetch(resolveApiUrl('/api/auth/me'), {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await readJsonResponse(res, 'Could not refresh account')
    if (epoch !== authEpoch.current || !readStoredAuth().token) return null
    if (!res.ok) return null
    if (data.user) {
      const remember = Boolean(localStorage.getItem(STORAGE_KEY))
      persist(token, data.user, remember)
    }
    return data.user || null
  }, [token, persist])

  const updateProfile = useCallback(
    async (payload) => {
      if (!token) throw new Error('Please log in first')
      const epoch = authEpoch.current
      const res = await fetch(resolveApiUrl('/api/auth/profile'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        const err = new Error(data.message || 'Could not update profile')
        err.errors = data.errors
        err.status = res.status
        throw err
      }
      if (epoch === authEpoch.current && readStoredAuth().token) {
        const remember = Boolean(localStorage.getItem(STORAGE_KEY))
        persist(token, data.user, remember)
      }
      return data
    },
    [token, persist]
  )

  useEffect(() => {
    let cancelled = false
    const epoch = authEpoch.current

    async function hydrate() {
      if (!token) {
        setLoading(false)
        return
      }

      try {
        const res = await fetch(resolveApiUrl('/api/auth/me'), {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await readJsonResponse(res, 'Session expired')
        if (cancelled || epoch !== authEpoch.current) return
        if (!readStoredAuth().token) return
        if (!res.ok) {
          // Only clear the session for real auth failures, not proxy blips.
          if (res.status === 401 || res.status === 403) {
            throw new Error(data.message || 'Session expired')
          }
          return
        }
        if (data.user) {
          const remember = Boolean(localStorage.getItem(STORAGE_KEY))
          persist(token, data.user, remember)
        }
      } catch {
        if (!cancelled && epoch === authEpoch.current) persist(null, null)
      } finally {
        if (!cancelled && epoch === authEpoch.current) setLoading(false)
      }
    }

    hydrate()
    return () => {
      cancelled = true
    }
  }, [token, persist])

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      isAuthenticated: Boolean(token && user),
      login,
      checkEmail,
      register,
      loginWithGoogle,
      verifyEmail,
      verifyEmailOtp,
      resendVerification,
      forgotPassword,
      resetPassword,
      updateProfile,
      refreshUser,
      beginLogout,
      logout,
      isLoggingOut: () => loggingOutRef.current,
    }),
    [
      token,
      user,
      loading,
      login,
      checkEmail,
      register,
      loginWithGoogle,
      verifyEmail,
      verifyEmailOtp,
      resendVerification,
      forgotPassword,
      resetPassword,
      updateProfile,
      refreshUser,
      beginLogout,
      logout,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
