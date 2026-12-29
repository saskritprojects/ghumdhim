import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

/**
 * When a signed-in session ends, send the user to the login page.
 */
export default function SessionRedirect() {
  const { isAuthenticated, loading, isLoggingOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const wasAuthenticated = useRef(false)

  useEffect(() => {
    if (loading) return

    if (
      wasAuthenticated.current &&
      !isAuthenticated &&
      !isLoggingOut?.() &&
      location.pathname !== '/login' &&
      location.pathname !== '/logging-out'
    ) {
      navigate('/login', { replace: true })
    }

    wasAuthenticated.current = isAuthenticated
  }, [isAuthenticated, loading, isLoggingOut, location.pathname, navigate])

  return null
}
