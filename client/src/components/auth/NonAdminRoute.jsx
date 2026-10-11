import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import LoadingPage from '../../pages/LoadingPage'
import PropTypes from 'prop-types'

/**
 * Restricts access for admins on public marketplace and tourist-facing pages.
 * If an authenticated user has the 'admin' role, they are redirected to /admin.
 */
export default function NonAdminRoute({ children }) {
  const { isAuthenticated, loading, user } = useAuth()

  if (loading) {
    return <LoadingPage message="Checking session…" />
  }

  if (isAuthenticated && user?.role === 'admin') {
    return <Navigate to="/admin" replace />
  }

  return children
}

NonAdminRoute.propTypes = {
  children: PropTypes.node,
}
