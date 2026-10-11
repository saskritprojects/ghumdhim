import { Link } from 'react-router-dom'
import { ShieldOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { dashboardPathForRole } from '../utils/roles'
import Button from '../components/ui/Button'

export default function UnauthorizedPage() {
  const { user, isAuthenticated } = useAuth()
  const dash = isAuthenticated ? dashboardPathForRole(user?.role) : '/'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-center">
      <ShieldOff className="h-12 w-12 text-muted" />
      <h1 className="gd-h2 mt-gd-4 text-ink">Access denied</h1>
      <p className="gd-body-sm mt-2 max-w-md text-muted">
        You do not have permission to view this page.
      </p>
      <div className="mt-gd-6 flex flex-wrap justify-center gap-2">
        <Button to={dash}>Go to dashboard</Button>
        <Button to="/" variant="outline">
          Public site
        </Button>
        {!isAuthenticated && (
          <Link to="/login" className="gd-body-sm font-semibold text-brand">
            Log in
          </Link>
        )}
      </div>
    </div>
  )
}
