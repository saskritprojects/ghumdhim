import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { dashboardPathForRole } from '../../utils/roles'
import PropTypes from 'prop-types'
import LoadingPage from '../../pages/LoadingPage'

export default function GuestOnlyRoute({ children }) {
  const { isAuthenticated, loading, user } = useAuth()

  // While auth is hydrating, don't redirect yet.
  if (loading) return <LoadingPage message="Checking session…" />

  if (isAuthenticated) {
    return <Navigate to={dashboardPathForRole(user?.role)} replace />
  }

  return children
}

GuestOnlyRoute.propTypes = {
  children: PropTypes.node,
}
