import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Globe2, MessageCircle } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import AvatarImage from '../components/ui/AvatarImage'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiFetch } from '../utils/api'
import { ROLE_LABELS } from '../utils/roles'

export default function TravellerProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { token, user: viewer, isAuthenticated, loading: authLoading } = useAuth()
  const toast = useToast()
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [messaging, setMessaging] = useState(false)

  useEffect(() => {
    if (authLoading) return undefined
    if (!isAuthenticated) {
      const next = encodeURIComponent(`/travellers/${id}`)
      navigate(`/login?next=${next}`, { replace: true })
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

  const chatBase =
    viewer?.role === 'guide'
      ? '/guide/chat'
      : viewer?.role === 'hotel'
        ? '/hotel/chat'
        : viewer?.role === 'activity'
          ? '/provider/chat'
          : ''
  const canMessageTourist =
    Boolean(chatBase) && user?.role === 'tourist'

  const messageTourist = async () => {
    if (!canMessageTourist || messaging) return
    setMessaging(true)
    const { ok, data } = await apiFetch('/api/chat/conversations', {
      method: 'POST',
      token,
      body: { touristId: user.id || id },
    })
    setMessaging(false)
    if (!ok) {
      toast.error(data?.message || 'Could not start chat')
      return
    }
    const conversationId = data?.conversation?._id || data?.conversation?.id
    navigate(
      conversationId
        ? `${chatBase}?conversation=${encodeURIComponent(conversationId)}`
        : chatBase
    )
  }

  return (
    <div className="gd-tprof">
      <Navbar />
      <div className="gd-tprof-wrap">
        <button
          type="button"
          className="gd-tprof-back"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {loading || authLoading ? (
          <div className="gd-tprof-card is-loading">
            <div className="gd-tprof-skel is-avatar" />
            <div className="gd-tprof-skel is-name" />
          </div>
        ) : error ? (
          <div className="gd-tprof-card">
            <p className="gd-tprof-error">{error}</p>
            <button
              type="button"
              className="gd-tprof-btn"
              onClick={() => navigate(-1)}
            >
              Back
            </button>
          </div>
        ) : (
          <div className="gd-tprof-card">
            <AvatarImage
              src={user.avatar}
              name={user.name}
              className="gd-tprof-avatar"
            />
            <h1 className="gd-tprof-name">
              {user.businessName || user.name}
            </h1>
            <p className="gd-tprof-role">
              {ROLE_LABELS[user.role] || user.role}
            </p>

            <dl className="gd-tprof-details">
              {user.nationality ? (
                <div className="gd-tprof-row">
                  <Globe2 className="gd-tprof-icon" />
                  <div>
                    <dt>Nationality</dt>
                    <dd>{user.nationality}</dd>
                  </div>
                </div>
              ) : null}
              {user.location ? (
                <div className="gd-tprof-row">
                  <MapPin className="gd-tprof-icon" />
                  <div>
                    <dt>Location</dt>
                    <dd>{user.location}</dd>
                  </div>
                </div>
              ) : null}
              {user.interests?.length ? (
                <div className="gd-tprof-block">
                  <dt>Interests</dt>
                  <dd className="gd-tprof-chips">
                    {user.interests.map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </dd>
                </div>
              ) : null}
              {user.travelStyle ? (
                <div className="gd-tprof-block">
                  <dt>Travel style</dt>
                  <dd className="gd-tprof-style">{user.travelStyle}</dd>
                </div>
              ) : null}
              {!user.nationality &&
              !user.location &&
              !user.interests?.length &&
              !user.travelStyle ? (
                <p className="gd-tprof-empty">
                  This traveller has not added extra profile details yet.
                </p>
              ) : null}
            </dl>

            <p className="gd-tprof-note">
              Contact details stay private. Continue in chat to message them.
            </p>
            <div className="gd-tprof-actions">
              {canMessageTourist ? (
                <button
                  type="button"
                  className="gd-tprof-btn"
                  disabled={messaging}
                  onClick={messageTourist}
                >
                  <MessageCircle className="h-4 w-4" />
                  {messaging ? 'Opening chat…' : 'Message'}
                </button>
              ) : null}
              <button
                type="button"
                className={`gd-tprof-btn${canMessageTourist ? ' is-ghost' : ''}`}
                onClick={() => navigate(-1)}
              >
                {canMessageTourist ? 'Back' : 'Back to chat'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
