import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Globe2 } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import AvatarImage from '../components/ui/AvatarImage'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../utils/api'
import { ROLE_LABELS } from '../utils/roles'

export default function TravellerProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { token, isAuthenticated, loading: authLoading } = useAuth()
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return undefined
    if (!isAuthenticated) {
      navigate('/login', { replace: true })
      return undefined
    }
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      const { ok, data } = await apiFetch(`/api/auth/users/${id}/public`, {
        token,
      })
      if (cancelled) return
      if (ok && data?.user) setUser(data.user)
      else setError(data?.message || 'Profile not found')
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, token, isAuthenticated, authLoading, navigate])

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />
      <Container className="py-gd-10">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mb-gd-4"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        {loading || authLoading ? (
          <div className="mx-auto max-w-lg animate-pulse rounded-gd-xl border border-line bg-white p-gd-8">
            <div className="mx-auto h-20 w-20 rounded-full bg-surface" />
            <div className="mx-auto mt-4 h-6 w-40 rounded bg-surface" />
          </div>
        ) : error ? (
          <div className="mx-auto max-w-lg rounded-gd-xl border border-line bg-white p-gd-8 text-center">
            <p className="gd-h4 text-ink">{error}</p>
            <Button
              type="button"
              className="mt-gd-4"
              size="sm"
              onClick={() => navigate(-1)}
            >
              Back to messages
            </Button>
          </div>
        ) : (
          <div className="mx-auto max-w-lg rounded-gd-xl border border-line bg-white p-gd-8 text-center shadow-gd-card">
            <AvatarImage
              src={user.avatar}
              name={user.name}
              className="mx-auto h-20 w-20 rounded-full object-cover"
            />
            <h1 className="gd-h3 mt-gd-4 text-ink">
              {user.businessName || user.name}
            </h1>
            <p className="gd-body-sm mt-1 text-muted">
              {ROLE_LABELS[user.role] || user.role}
            </p>

            <dl className="mt-gd-6 space-y-3 text-left">
              {user.nationality ? (
                <div className="flex items-start gap-2">
                  <Globe2 className="mt-0.5 h-4 w-4 text-brand" />
                  <div>
                    <dt className="gd-caption text-muted">Nationality</dt>
                    <dd className="gd-body-sm font-semibold text-ink">
                      {user.nationality}
                    </dd>
                  </div>
                </div>
              ) : null}
              {user.location ? (
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 text-brand" />
                  <div>
                    <dt className="gd-caption text-muted">Location</dt>
                    <dd className="gd-body-sm font-semibold text-ink">
                      {user.location}
                    </dd>
                  </div>
                </div>
              ) : null}
              {user.interests?.length ? (
                <div>
                  <dt className="gd-caption text-muted">Interests</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {user.interests.map((item) => (
                      <span
                        key={item}
                        className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-dark"
                      >
                        {item}
                      </span>
                    ))}
                  </dd>
                </div>
              ) : null}
              {user.travelStyle ? (
                <div>
                  <dt className="gd-caption text-muted">Travel style</dt>
                  <dd className="gd-body-sm font-semibold capitalize text-ink">
                    {user.travelStyle}
                  </dd>
                </div>
              ) : null}
              {!user.nationality &&
              !user.location &&
              !user.interests?.length &&
              !user.travelStyle ? (
                <p className="gd-body-sm text-muted">
                  This traveller has not added extra profile details yet.
                </p>
              ) : null}
            </dl>

            <p className="gd-caption mt-gd-6 text-muted">
              Contact details stay private. Continue in chat to message them.
            </p>
            <Button
              type="button"
              className="mt-gd-4"
              size="sm"
              onClick={() => navigate(-1)}
            >
              Back to chat
            </Button>
          </div>
        )}
      </Container>
    </div>
  )
}
