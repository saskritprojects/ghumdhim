import { useEffect, useRef, useState } from 'react'
import AvatarImage from '../components/ui/AvatarImage'
import { validateImageValue } from '../components/ui/ImageInput'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import {
  User,
  Mail,
  Phone,
  Globe2,
  Building2,
  Bell,
  Compass,
  ShieldCheck,
  KeyRound,
  Camera,
  MapPin,
  LocateFixed,
  Loader2,
  X,
} from 'lucide-react'
import Cropper from 'react-easy-crop'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import Button from '../components/ui/Button'
import Select from '../components/ui/Select'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { isProviderRole, kycPathForRole, ROLE_LABELS } from '../utils/roles'
import { uploadImageFile } from '../utils/uploadImage'
import { resolveApiUrl } from '../utils/api'
import { useUserLocation } from '../context/LocationContext'
import GuideListingSection from '../components/profile/GuideListingSection'
import PlaceSearchField from '../components/ui/PlaceSearchField'

const INTERESTS = [
  { id: 'trekking', label: 'Trekking' },
  { id: 'hiking', label: 'Hiking' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'nature', label: 'Nature' },
  { id: 'culture', label: 'Culture' },
  { id: 'food', label: 'Food' },
  { id: 'wildlife', label: 'Wildlife' },
  { id: 'photography', label: 'Photography' },
  { id: 'historical', label: 'Historical' },
  { id: 'mountains', label: 'Mountains' },
  { id: 'lakes', label: 'Lakes' },
  { id: 'waterfalls', label: 'Waterfalls' },
  { id: 'festivals', label: 'Festivals' },
]

export default function ProfilePage() {
  const [searchParams] = useSearchParams()
  const { user, loading, isAuthenticated, updateProfile, refreshUser, token } =
    useAuth()
  const { activeLocation, lat, lng, enableAlways, loading: locationLoading } =
    useUserLocation()
  const toast = useToast()
  const [saving, setSaving] = useState(false)
  const [, setErrors] = useState({})
  const [tab, setTab] = useState('profile') // 'profile' | 'listing' | 'settings'
  const setupRequested = searchParams.get('setup') === 'business'
  const isHotel = user?.role === 'hotel'
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false)
  const photoMenuRef = useRef(null)
  const avatarFileRef = useRef(null)
  const [avatarCropOpen, setAvatarCropOpen] = useState(false)
  const [avatarCropSrc, setAvatarCropSrc] = useState('')
  const [avatarOriginalFile, setAvatarOriginalFile] = useState(null)
  const [avatarCrop, setAvatarCrop] = useState({ x: 0, y: 0 })
  const [avatarZoom, setAvatarZoom] = useState(1)
  const [avatarCroppedAreaPixels, setAvatarCroppedAreaPixels] = useState(null)
  const [avatarCropping, setAvatarCropping] = useState(false)
  const [avatarUrlOpen, setAvatarUrlOpen] = useState(false)
  const [avatarUrlDraft, setAvatarUrlDraft] = useState('')
  const [avatarUrlError, setAvatarUrlError] = useState('')
  const [notifPrefs, setNotifPrefs] = useState({
    emailUpdates: true,
    bookingUpdates: true,
  })

  const [passkeyEnabled, setPasskeyEnabled] = useState(false)
  const [twoFA, setTwoFA] = useState({
    email: true,
    passkey: false,
    googleApp: false,
  })
  const [hasPasswordLocal, setHasPasswordLocal] = useState(Boolean(user?.hasPassword))
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [emailForm, setEmailForm] = useState({
    email: '',
    password: '',
  })
  const [newsletterStatus, setNewsletterStatus] = useState('idle') // idle | sending | done | error
  const [newsletterMessage, setNewsletterMessage] = useState('')
  const [newsletterUnsubscribing, setNewsletterUnsubscribing] = useState(false)
  const [form, setForm] = useState({
    name: '',
    phone: '',
    nationality: '',
    location: '',
    locationLat: null,
    locationLng: null,
    interests: [],
    travelStyle: '',
    businessName: '',
    avatar: '',
  })

  useEffect(() => {
    if (!user) return
    setForm({
      name: user.name || '',
      phone: user.phone || '',
      nationality: user.nationality || '',
      location: user.location || '',
      locationLat: user.locationLat ?? null,
      locationLng: user.locationLng ?? null,
      interests: user.interests || [],
      travelStyle: user.travelStyle || '',
      businessName: user.businessName || '',
      avatar: user.avatar || '',
    })
    setErrors({})
  }, [user])

  useEffect(() => {
    if (!activeLocation) return
    setForm((prev) => ({
      ...prev,
      location: activeLocation,
      locationLat: lat,
      locationLng: lng,
    }))
  }, [activeLocation, lat, lng])

  useEffect(() => {
    if (!photoMenuOpen) return undefined

    const onPointerDown = (event) => {
      if (!photoMenuRef.current?.contains(event.target)) {
        setPhotoMenuOpen(false)
      }
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPhotoMenuOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [photoMenuOpen])

  // Close avatar dropdown/modals when switching tabs.
  useEffect(() => {
    setPhotoMenuOpen(false)
    setAvatarCropOpen(false)
    setAvatarUrlOpen(false)
  }, [tab])

  useEffect(() => {
    setHasPasswordLocal(Boolean(user?.hasPassword))
  }, [user?.hasPassword])

  useEffect(() => {
    setTwoFA((prev) => ({
      ...prev,
      googleApp: Boolean(user?.authProviders?.includes('google')),
    }))
  }, [user?.authProviders])

  // Initialize newsletter subscription state from localStorage
  useEffect(() => {
    const userEmail = (user?.email || '').trim()
    if (!userEmail) return
    try {
      const stored = window.localStorage.getItem('ghumdhim_newsletter_email') || ''
      if (stored && stored.toLowerCase() === userEmail.toLowerCase()) {
        setNewsletterStatus('done')
        setNewsletterMessage('Thanks for subscribing!')
      }
    } catch {
      // ignore localStorage failures
    }
  }, [user?.email])

  if (loading) {
    return (
      <div className="gd-acct min-h-screen bg-bg">
        <Navbar />
        <div className="animate-pulse py-gd-16">
          <Container>
            <div className="mx-auto h-64 max-w-5xl rounded-gd-xl bg-surface" />
          </Container>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  const provider = isProviderRole(user?.role)
  const isGuide = user?.role === 'guide'
  const googleConnected = user?.authProviders?.includes('google')
  const activeTab = tab === 'listing' && !isGuide ? 'profile' : tab

  const TAB_COPY = {
    profile: {
      title: 'Profile',
      subtitle: 'Update your profile and preferences in one clean place.',
    },
    listing: {
      title: 'Guide listing',
      subtitle:
        'The professional details travellers see on your public guide page.',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Update your email, password, and newsletter subscription.',
    },
  }

  const toggleInterest = (id) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(id)
        ? prev.interests.filter((item) => item !== id)
        : [...prev.interests, id],
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrors({})
    const avatarError = validateImageValue(form.avatar)
    if (avatarError) {
      setErrors({ avatar: avatarError })
      toast.error(avatarError)
      return
    }

    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        nationality: form.nationality.trim(),
        location: form.location.trim(),
        locationLat: form.locationLat,
        locationLng: form.locationLng,
        avatar: form.avatar.trim(),
      }
      if (provider && !isHotel && !isGuide) {
        payload.businessName = form.businessName.trim()
      } else if (!provider) {
        payload.interests = form.interests
        payload.travelStyle = form.travelStyle
      }
      await updateProfile(payload)
      toast.success('Profile updated')
    } catch (err) {
      if (err.errors) setErrors(err.errors)
      toast.error(err.message || 'Could not update profile')
    } finally {
      setSaving(false)
    }
  }

  const handleRemoveAvatar = () => {
    setForm((prev) => ({ ...prev, avatar: '' }))
    setErrors((prev) => ({ ...prev, avatar: undefined }))
  }

  const handleDetectLocation = async () => {
    try {
      const place = await enableAlways()
      setForm((prev) => ({
        ...prev,
        location: place.streetAddress || place.location,
        locationLat: place.lat,
        locationLng: place.lng,
      }))
      toast.success(`Location set to ${place.streetAddress || place.location}`)
    } catch (err) {
      toast.error(err.message || 'Could not get your location')
    }
  }

  const handleSyncGoogleAvatar = () => {
    if (!user?.googleAvatar) return
    setForm((prev) => ({ ...prev, avatar: user.googleAvatar }))
    setErrors((prev) => ({ ...prev, avatar: undefined }))
    toast.info('Google profile photo restored. Save profile to keep it.')
  }

  const createImage = (url) =>
    new Promise((resolve, reject) => {
      const img = new Image()
      img.addEventListener('load', () => resolve(img))
      img.addEventListener('error', (e) => reject(e))
      img.setAttribute('crossOrigin', 'anonymous')
      img.src = url
    })

  const getCroppedBlob = async (imageSrc, areaPixels) => {
    const image = await createImage(imageSrc)
    const canvas = document.createElement('canvas')
    canvas.width = areaPixels.width
    canvas.height = areaPixels.height

    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    ctx.drawImage(
      image,
      areaPixels.x,
      areaPixels.y,
      areaPixels.width,
      areaPixels.height,
      0,
      0,
      areaPixels.width,
      areaPixels.height
    )

    const mimeType = avatarOriginalFile?.type || 'image/jpeg'
    return await new Promise((resolve) =>
      canvas.toBlob(resolve, mimeType, 0.95)
    )
  }

  const closeAvatarCrop = () => {
    if (avatarCropSrc?.startsWith('blob:')) URL.revokeObjectURL(avatarCropSrc)
    setAvatarCropOpen(false)
    setAvatarCropSrc('')
    setAvatarOriginalFile(null)
    setAvatarCrop({ x: 0, y: 0 })
    setAvatarZoom(1)
    setAvatarCroppedAreaPixels(null)
    setAvatarCropping(false)
  }

  const handleAvatarFileSelected = async (file) => {
    if (!file) return
    if (!file.type?.startsWith('image/')) {
      setAvatarUrlError('Please choose a valid image file')
      return
    }

    setAvatarUrlError('')
    const objectUrl = URL.createObjectURL(file)
    setAvatarOriginalFile(file)
    setAvatarCropSrc(objectUrl)
    setAvatarCrop({ x: 0, y: 0 })
    setAvatarZoom(1)
    setAvatarCroppedAreaPixels(null)
    setAvatarCropOpen(true)
  }

  const handleNewsletterSubscribe = async () => {
    const email = (user?.email || '').trim()
    if (!email) {
      toast.error('Email is not available for newsletter subscription.')
      return
    }

    setNewsletterStatus('sending')
    setNewsletterMessage('')
    try {
      const res = await fetch(resolveApiUrl('/api/newsletter/subscribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Subscribe failed')

      setNewsletterStatus('done')
      setNewsletterMessage(data.message || 'Thanks for subscribing!')
      try {
        window.localStorage.setItem('ghumdhim_newsletter_email', email)
      } catch {
        // ignore localStorage failures
      }
      toast.success('Subscribed to newsletter')
    } catch (err) {
      setNewsletterStatus('error')
      setNewsletterMessage(err.message || 'Could not subscribe. Try again.')
      toast.error(err.message || 'Could not subscribe.')
    }
  }

  const handleNewsletterUnsubscribe = async () => {
    const email = (user?.email || '').trim()
    if (!email) return

    setNewsletterUnsubscribing(true)
    setNewsletterStatus('sending')
    setNewsletterMessage('')

    try {
      const res = await fetch(resolveApiUrl('/api/newsletter/unsubscribe'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Unsubscribe failed')

      try {
        window.localStorage.removeItem('ghumdhim_newsletter_email')
      } catch {
        // ignore
      }

      setNewsletterStatus('idle')
      setNewsletterMessage('')
      toast.success(data.message || 'You are unsubscribed.')
    } catch (err) {
      setNewsletterStatus('error')
      setNewsletterMessage(err.message || 'Could not unsubscribe. Try again.')
      toast.error(err.message || 'Could not unsubscribe.')
    } finally {
      setNewsletterUnsubscribing(false)
    }
  }

  const validateClientPassword = (pw) => {
    if (!pw || pw.length < 8) return 'Password must be at least 8 characters'
    if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
      return 'Password must include letters and numbers'
    }
    return null
  }

  const handleChangeOrCreatePassword = async () => {
    setPasswordError('')
    setPasswordBusy(true)
    try {
      const hasPassword = Boolean(hasPasswordLocal)
      const { oldPassword, newPassword, confirmPassword } = passwordForm

      if (!newPassword) {
        setPasswordError('New password is required')
        return
      }

      const pwError = validateClientPassword(newPassword)
      if (pwError) {
        setPasswordError(pwError)
        return
      }

      if (newPassword !== confirmPassword) {
        setPasswordError('Passwords do not match')
        return
      }

      if (hasPassword && !oldPassword) {
        setPasswordError('Old password is required')
        return
      }

      const res = await fetch(resolveApiUrl('/api/auth/password'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(
          hasPassword
            ? { oldPassword, password: newPassword, confirmPassword }
            : { password: newPassword, confirmPassword }
        ),
      })

      const data = await res.json()
      if (!res.ok) {
        const message =
          data?.message ||
          data?.errors?.oldPassword ||
          data?.errors?.password ||
          'Could not update password'
        setPasswordError(message)
        return
      }

      toast.success(data.message || 'Password updated')
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' })
      setHasPasswordLocal(true)
    } catch (err) {
      setPasswordError(err.message || 'Could not update password')
    } finally {
      setPasswordBusy(false)
    }
  }

  const handleChangeEmail = async () => {
    setEmailError('')
    const nextEmail = emailForm.email.trim()
    if (!nextEmail) {
      setEmailError('New email is required')
      return
    }
    if (hasPasswordLocal && !emailForm.password) {
      setEmailError('Current password is required')
      return
    }

    setEmailBusy(true)
    try {
      const res = await fetch(resolveApiUrl('/api/auth/email'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: nextEmail,
          password: emailForm.password,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setEmailError(
          data?.errors?.email ||
            data?.errors?.password ||
            data?.message ||
            'Could not update email'
        )
        return
      }
      toast.success(data.message || 'Email updated')
      setEmailForm({ email: '', password: '' })
      await refreshUser?.()
    } catch (err) {
      setEmailError(err.message || 'Could not update email')
    } finally {
      setEmailBusy(false)
    }
  }

  return (
    <div className="gd-acct min-h-screen bg-bg">
      <Navbar />
      <main className="bg-gradient-to-b from-brand-soft/25 via-bg to-surface py-gd-6 sm:py-gd-8">
        <Container wide>
          <div className="relative mx-auto">
            {/* Top background accent */}
            <div className="pointer-events-none absolute -top-28 left-1/2 h-72 w-[800px] -translate-x-1/2 rounded-full bg-gradient-to-r from-brand-soft/55 via-panel to-transparent blur-2xl" />

            {user?.verificationStatus === 'suspended' ? (
              <div className="gd-profile-suspend">
                <strong>Account suspended</strong>
                {user.suspensionReason || user.verificationNotes ? (
                  <span className="gd-profile-suspend-reason">
                    : {user.suspensionReason || user.verificationNotes}
                  </span>
                ) : null}
              </div>
            ) : null}

            <div className="relative mb-gd-4 flex flex-col gap-gd-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
                  {ROLE_LABELS[user?.role] || 'Account'}
                </p>
                <h1 className="gd-h2 mt-2 text-ink">
                  {TAB_COPY[activeTab].title}
                </h1>
                <p className="gd-body-sm mt-2 text-muted">
                  {TAB_COPY[activeTab].subtitle}
                </p>
              </div>

              <div className="flex w-full gap-2 lg:w-auto">
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className={[
                    'flex flex-1 items-center justify-center gap-2 rounded-gd-lg border px-4 py-2.5 text-sm font-semibold transition lg:flex-none',
                    activeTab === 'profile'
                      ? 'border-brand bg-brand-soft text-brand-dark'
                      : 'border-line bg-panel/60 text-muted hover:bg-elevated',
                  ].join(' ')}
                >
                  <User className="h-4 w-4" />
                  Profile
                </button>
                {isGuide ? (
                  <button
                    type="button"
                    onClick={() => setTab('listing')}
                    className={[
                      'flex flex-1 items-center justify-center gap-2 rounded-gd-lg border px-4 py-2.5 text-sm font-semibold transition lg:flex-none',
                      activeTab === 'listing'
                        ? 'border-brand bg-brand-soft text-brand-dark'
                        : 'border-line bg-panel/60 text-muted hover:bg-elevated',
                    ].join(' ')}
                  >
                    <Compass className="h-4 w-4" />
                    Guide listing
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setTab('settings')}
                  className={[
                    'flex flex-1 items-center justify-center gap-2 rounded-gd-lg border px-4 py-2.5 text-sm font-semibold transition lg:flex-none',
                    activeTab === 'settings'
                      ? 'border-brand bg-brand-soft text-brand-dark'
                      : 'border-line bg-panel/60 text-muted hover:bg-elevated',
                  ].join(' ')}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Settings
                </button>
              </div>
            </div>

            {provider &&
            user?.verificationStatus !== 'verified' &&
            user?.verificationStatus !== 'suspended' ? (
              <div
                className={`relative mb-gd-4 rounded-gd-xl border p-gd-4 ${
                  setupRequested
                    ? 'border-brand/30 bg-brand-soft/60'
                    : 'border-amber-200 bg-amber-50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-gd-lg bg-panel text-brand">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="gd-body-sm text-ink">
                      {user?.verificationStatus === 'rejected'
                        ? `KYC Verify was rejected: ${
                            user?.verificationNotes
                              ? `Reason: ${user.verificationNotes}. `
                              : ''
                          }Open KYC Verify, update the document photos, and submit again.`
                        : user?.kycSubmittedAt
                          ? 'KYC Verify is waiting for admin review: Your citizenship and business document photos are with admin. Verification finishes after KYC is approved.'
                          : 'Complete KYC Verify: Your account is ready. Upload your citizenship photo and business document photo on KYC Verify before an admin can verify this account.'}
                    </p>
                    <Link
                      to={kycPathForRole(user?.role)}
                      className="mt-2 inline-flex text-[13px] font-semibold text-brand"
                    >
                      Open KYC Verify
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'listing' ? <GuideListingSection /> : null}

            <form
              onSubmit={handleSubmit}
              className={`relative rounded-gd-2xl border border-line bg-panel/70 p-gd-4 shadow-gd-card backdrop-blur-[2px] sm:p-gd-6 ${
                activeTab === 'listing' ? 'hidden' : ''
              }`}
            >
              <div className="pointer-events-none absolute -right-24 -top-24 h-52 w-52 rounded-full bg-gradient-to-br from-brand-soft/55 via-panel to-transparent blur-2xl" />

              <div
                className={`relative grid gap-gd-4 lg:items-start ${
                  activeTab === 'profile'
                    ? 'lg:grid-cols-[320px_1fr]'
                    : 'lg:grid-cols-1'
                }`}
              >
                {/* Sidebar */}
                <div className={activeTab === 'profile' ? 'relative z-20 space-y-gd-3' : 'hidden'}>
                  <div
                    className={`relative z-20 rounded-gd-xl border border-line bg-surface p-gd-4 ${
                      activeTab === 'profile' ? '' : 'hidden'
                    }`}
                  >
                      <div className="relative z-30 flex items-center gap-gd-4">
                        <div ref={photoMenuRef} className="relative">
                          <AvatarImage
                            src={form.avatar || user?.avatar}
                            name={user?.name}
                            className="h-20 w-20 shrink-0 rounded-full border-4 border-brand-soft object-cover"
                          />

                          <button
                            type="button"
                            aria-label="Change profile image"
                            className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel/90 shadow-gd-card transition hover:bg-elevated"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPhotoMenuOpen((v) => !v)
                            }}
                          >
                            <Camera className="h-4 w-4 text-muted" />
                          </button>

                          {photoMenuOpen ? (
                          <div className="absolute left-0 top-full z-[200] w-max min-w-[220px] mt-2 rounded-gd-xl border border-line bg-panel p-2 shadow-gd-card">
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 rounded-gd-lg px-3 py-2 text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand whitespace-nowrap"
                                onClick={() => {
                                  setPhotoMenuOpen(false)
                                  avatarFileRef.current?.click()
                                }}
                              >
                                <Camera className="h-4 w-4 text-brand" />
                                Upload image
                              </button>

                              <button
                                type="button"
                                className="mt-1 flex w-full items-center gap-2 rounded-gd-lg px-3 py-2 text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand whitespace-nowrap"
                                onClick={() => {
                                  setPhotoMenuOpen(false)
                                  setAvatarUrlOpen(true)
                                  setAvatarUrlDraft(form.avatar || user?.avatar || '')
                                  setAvatarUrlError('')
                                }}
                              >
                                <Globe2 className="h-4 w-4 text-brand" />
                                Use Url
                              </button>

                              {(form.avatar || user?.avatar) ? (
                                <button
                                  type="button"
                                  className="mt-1 flex w-full items-center gap-2 rounded-gd-lg px-3 py-2 text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand whitespace-nowrap"
                                  onClick={() => {
                                    handleRemoveAvatar()
                                    setPhotoMenuOpen(false)
                                  }}
                                >
                                  <ShieldCheck className="h-4 w-4 text-brand" />
                                  Remove image
                                </button>
                              ) : null}

                              {googleConnected ? (
                                <button
                                  type="button"
                                  className="mt-1 flex w-full items-center gap-2 rounded-gd-lg px-3 py-2 text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand whitespace-nowrap"
                                  onClick={() => {
                                    handleSyncGoogleAvatar()
                                    setPhotoMenuOpen(false)
                                  }}
                                >
                                  <ShieldCheck className="h-4 w-4 text-brand" />
                                  Sync Image
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          {!isHotel ? (
                            <>
                              <h2 className="gd-h3 text-ink">{user?.name}</h2>
                              <p className="gd-body-sm mt-1 text-muted">{user?.email}</p>
                            </>
                          ) : null}
                          <div className={`${isHotel ? '' : 'mt-gd-3 '}flex flex-wrap items-center gap-2`}>
                            <span className="inline-flex items-center rounded-full bg-brand-soft px-3 py-1 text-[12px] font-semibold text-brand-dark">
                              {ROLE_LABELS[user?.role] || user?.role}
                            </span>
                            {provider ? (
                              <span
                                className={[
                                  'inline-flex items-center rounded-full px-3 py-1 text-[12px] font-semibold',
                                  user?.verificationStatus === 'verified'
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : user?.verificationStatus === 'rejected'
                                      ? 'bg-red-50 text-red-700'
                                      : user?.verificationStatus === 'suspended'
                                        ? 'bg-stone-100 text-stone-600'
                                        : 'bg-amber-50 text-amber-800',
                                ].join(' ')}
                              >
                                {user?.verificationStatus === 'verified'
                                  ? 'Verified'
                                  : user?.verificationStatus === 'rejected'
                                    ? 'Rejected'
                                    : user?.verificationStatus === 'suspended'
                                      ? 'Suspended'
                                      : user?.kycSubmittedAt ||
                                          user?.verificationStatus === 'pending'
                                        ? 'Pending admin review'
                                        : 'KYC not submitted'}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="mt-gd-4 border-t border-line pt-gd-4">
                        <span className="gd-label inline-flex items-center gap-1.5 text-ink">
                          <MapPin className="h-3.5 w-3.5 text-brand" />
                          Location / address
                        </span>
                        <div className="mt-1.5 flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <PlaceSearchField
                              token={token}
                              value={form.location}
                              placeholder="e.g. Kathmandu, Bagmati, Nepal"
                              inputClassName="h-10 w-full rounded-gd-lg border border-line bg-panel px-3 text-[13px] outline-none focus:border-brand"
                              onChange={(next) =>
                                setForm((p) => ({
                                  ...p,
                                  location: next,
                                  locationLat: null,
                                  locationLng: null,
                                }))
                              }
                            />
                          </div>
                          <button
                            type="button"
                            title={locationLoading ? 'Detecting…' : 'Get my location'}
                            aria-label={
                              locationLoading ? 'Detecting location' : 'Get my location'
                            }
                            disabled={locationLoading}
                            onClick={handleDetectLocation}
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-gd-lg border border-line bg-panel text-brand transition hover:bg-brand-soft disabled:opacity-60"
                          >
                            {locationLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <LocateFixed className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        <p className="mt-1.5 text-[11px] text-muted">
                          {form.location
                            ? 'Saved as your itinerary starting point.'
                            : 'Used as your itinerary starting point.'}
                        </p>
                      </div>
                    </div>

                  {/* Preferences card below avatar/name */}
                  <div
                    className={`rounded-gd-xl border border-line bg-panel/60 p-gd-4 ${
                      activeTab === 'profile' ? '' : 'hidden'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-brand" />
                      <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
                        Preferences
                      </p>
                    </div>

                    <div className="mt-gd-4">
                      <p className="gd-label text-ink">
                        Notification preferences
                      </p>

                      <div className="mt-gd-3 space-y-2">
                        <label className="flex items-center justify-between gap-3 rounded-gd-lg border border-line bg-panel/60 p-3">
                          <span className="gd-body-sm text-ink">
                            Email updates
                          </span>
                          <input
                            type="checkbox"
                            checked={notifPrefs.emailUpdates}
                            onChange={(e) =>
                              setNotifPrefs((p) => ({
                                ...p,
                                emailUpdates: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 rounded border-line text-brand"
                          />
                        </label>

                        {user?.role !== 'admin' ? (
                          <label className="flex items-center justify-between gap-3 rounded-gd-lg border border-line bg-panel/60 p-3">
                            <span className="gd-body-sm text-ink">
                              Booking updates
                            </span>
                            <input
                              type="checkbox"
                              checked={notifPrefs.bookingUpdates}
                              onChange={(e) =>
                                setNotifPrefs((p) => ({
                                  ...p,
                                  bookingUpdates: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 rounded border-line text-brand"
                            />
                          </label>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <input
                    ref={avatarFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleAvatarFileSelected(e.target.files?.[0])
                      e.target.value = ''
                      setPhotoMenuOpen(false)
                    }}
                  />

                  {avatarCropOpen ? (
                    <div className="gd-acct-overlay fixed inset-0 z-[250] flex items-center justify-center p-4">
                      <div className="w-full max-w-3xl rounded-gd-2xl border border-line bg-panel p-gd-4 shadow-gd-card">
                        <div className="flex items-center justify-between gap-3 border-b border-line pb-gd-3">
                          <div>
                            <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
                              Crop image
                            </p>
                            <p className="gd-body-sm mt-1 text-muted">
                              Drag and zoom, then click “Crop”.
                            </p>
                          </div>
                          <button
                            type="button"
                            className="rounded-gd-md p-2 text-muted transition hover:bg-surface hover:text-brand"
                            onClick={closeAvatarCrop}
                          >
                            <X className="h-5 w-5" />
                          </button>
                        </div>

                        <div className="mt-gd-4">
                          <div className="relative h-[360px] w-full overflow-hidden rounded-gd-xl bg-surface">
                            <Cropper
                              image={avatarCropSrc}
                              crop={avatarCrop}
                              zoom={avatarZoom}
                              aspect={1}
                              onCropChange={setAvatarCrop}
                              onZoomChange={setAvatarZoom}
                              onCropComplete={(_, areaPixels) =>
                                setAvatarCroppedAreaPixels(areaPixels)
                              }
                            />
                          </div>

                          <div className="mt-gd-4 flex items-center gap-4">
                            <p className="gd-caption text-muted">Zoom</p>
                            <input
                              type="range"
                              min={1}
                              max={3}
                              step={0.1}
                              value={avatarZoom}
                              onChange={(e) =>
                                setAvatarZoom(Number(e.target.value))
                              }
                              className="w-full"
                            />
                          </div>
                        </div>

                        <div className="mt-gd-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-gd-3">
                          <Button type="button" variant="outline" onClick={closeAvatarCrop}>
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            disabled={avatarCropping || !avatarCroppedAreaPixels}
                            onClick={async () => {
                              if (!avatarCroppedAreaPixels) return
                              try {
                                setAvatarCropping(true)
                                const croppedBlob = await getCroppedBlob(
                                  avatarCropSrc,
                                  avatarCroppedAreaPixels
                                )
                                if (!croppedBlob) throw new Error('Could not crop image')

                                if (token) {
                                  const fileName =
                                    avatarOriginalFile?.name?.replace(/\.[^/.]+$/, '') || 'avatar'
                                  const ext =
                                    croppedBlob.type?.split('/')[1] || 'jpg'
                                  const croppedFile = new File(
                                    [croppedBlob],
                                    `${fileName}-cropped.${ext}`,
                                    { type: croppedBlob.type }
                                  )
                                  const uploaded = await uploadImageFile(croppedFile, token)
                                  setForm((p) => ({ ...p, avatar: uploaded.url }))
                                } else {
                                  const dataUrl = await new Promise((resolve) => {
                                    const reader = new FileReader()
                                    reader.onload = () => resolve(reader.result)
                                    reader.readAsDataURL(croppedBlob)
                                  })
                                  setForm((p) => ({ ...p, avatar: dataUrl }))
                                }
                                closeAvatarCrop()
                              } catch (err) {
                                toast.error(err.message || 'Could not crop image')
                                setAvatarCropping(false)
                              }
                            }}
                          >
                            {avatarCropping ? 'Cropping…' : 'Crop'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {avatarUrlOpen ? (
                    <div className="gd-acct-overlay fixed inset-0 z-[250] flex items-center justify-center p-4">
                      <div className="w-full max-w-md rounded-gd-2xl border border-line bg-panel p-gd-4 shadow-gd-card">
                        <div className="flex items-center justify-between gap-3 border-b border-line pb-gd-3">
                          <div>
                            <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
                              Use image URL
                            </p>
                            <p className="gd-body-sm mt-1 text-muted">
                              Paste a valid image link for your avatar.
                            </p>
                          </div>
                          <button
                            type="button"
                            className="rounded-gd-md p-2 text-muted transition hover:bg-surface hover:text-brand"
                            onClick={() => setAvatarUrlOpen(false)}
                          >
                            <X className="h-5 w-5" />
                          </button>
                        </div>

                        <label className="flex flex-col gap-1.5">
                          <span className="gd-label text-ink">Image URL</span>
                          <input
                            type="url"
                            value={avatarUrlDraft}
                            placeholder="https://example.com/photo.jpg"
                            onChange={(e) => {
                              setAvatarUrlDraft(e.target.value)
                              setAvatarUrlError('')
                            }}
                            className="h-10 w-full rounded-gd-lg border border-line px-3 outline-none focus:border-brand"
                          />
                        </label>

                        {avatarUrlError ? (
                          <p className="mt-2 text-[12px] font-medium text-red-500">
                            {avatarUrlError}
                          </p>
                        ) : null}

                        <div className="mt-gd-4 flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setAvatarUrlOpen(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            onClick={() => {
                              const maybeError = validateImageValue(avatarUrlDraft)
                              if (maybeError) {
                                setAvatarUrlError(maybeError)
                                return
                              }
                              setForm((p) => ({ ...p, avatar: avatarUrlDraft.trim() }))
                              setAvatarUrlOpen(false)
                            }}
                          >
                            Use Url
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Main content */}
                <div className="space-y-gd-4">
                  <div
                    className={[
                      'rounded-gd-xl border border-line bg-panel/70 p-gd-4',
                      activeTab === 'settings'
                        ? 'border-0 bg-transparent p-0 shadow-none'
                        : '',
                    ].join(' ')}
                  >
                    <div className={activeTab === 'profile' ? '' : 'hidden'}>
                      <>
                        <div className="mb-gd-3">
                          <h2 className="gd-h3 mt-2 text-ink">Profile</h2>
                          <p className="gd-body-sm mt-1 text-muted">
                            Update your profile and preferences in one clean place.
                          </p>
                        </div>

                        <div className="grid gap-gd-4 sm:grid-cols-2">
                          <label className="flex flex-col gap-1.5 sm:col-span-2">
                            <span className="gd-label inline-flex items-center gap-1.5 text-ink">
                              <User className="h-3.5 w-3.5 text-brand" />
                              Full name
                            </span>
                            <input
                              required
                              value={form.name}
                              onChange={(e) =>
                                setForm((p) => ({ ...p, name: e.target.value }))
                              }
                              className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                            />
                          </label>

                          {provider && !isHotel && !isGuide ? (
                            <label className="flex flex-col gap-1.5 sm:col-span-2">
                              <span className="gd-label inline-flex items-center gap-1.5 text-ink">
                                <Building2 className="h-3.5 w-3.5 text-brand" />
                                Business / professional name
                              </span>
                              <input
                                required
                                autoFocus={false}
                                value={form.businessName}
                                onChange={(e) =>
                                  setForm((p) => ({
                                    ...p,
                                    businessName: e.target.value,
                                  }))
                                }
                                className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                              />
                            </label>
                          ) : null}

                          <label className="flex flex-col gap-1.5">
                            <span className="gd-label inline-flex items-center gap-1.5 text-ink">
                              <Phone className="h-3.5 w-3.5 text-brand" />
                              Phone (optional)
                            </span>
                            <input
                              value={form.phone}
                              onChange={(e) =>
                                setForm((p) => ({ ...p, phone: e.target.value }))
                              }
                              className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                            />
                          </label>

                          <label className="flex flex-col gap-1.5">
                            <span className="gd-label inline-flex items-center gap-1.5 text-ink">
                              <Globe2 className="h-3.5 w-3.5 text-brand" />
                              Nationality
                            </span>
                            <input
                              value={form.nationality}
                              onChange={(e) =>
                                setForm((p) => ({
                                  ...p,
                                  nationality: e.target.value,
                                }))
                              }
                              className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                            />
                          </label>

                          <div className="flex flex-col gap-1.5 sm:col-span-2">
                            <span className="gd-label inline-flex items-center gap-1.5 text-ink">
                              <Mail className="h-3.5 w-3.5 text-brand" />
                              Email
                            </span>
                            <input
                              disabled
                              value={user?.email || ''}
                              className="h-11 rounded-gd-lg border border-line bg-surface px-3.5 text-muted"
                            />
                          </div>
                        </div>

                        {/* Preferences moved to sidebar (below avatar/name). */}
                      </>
                    </div>
                    <div className={activeTab === 'settings' ? '' : 'hidden'}>
                      <div className="space-y-gd-4">
                        <div className="grid gap-gd-4 lg:grid-cols-2">
                          <div className="rounded-gd-xl border border-line bg-panel/60 p-gd-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
                                  Security
                                </p>
                                {/* UI description removed as requested */}
                              </div>
                              <ShieldCheck className="mt-1 h-5 w-5 text-brand" />
                            </div>

                            <div className="mt-gd-4 space-y-gd-3">
                              <div className="rounded-gd-lg border border-line bg-panel/70 p-gd-4">
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="gd-label text-ink">Change email</p>
                                    <p className="gd-body-sm mt-1 text-muted">
                                      Current email:{' '}
                                      <span className="font-semibold text-ink">
                                        {user?.email}
                                      </span>
                                    </p>
                                  </div>
                                  <Mail className="mt-1 h-5 w-5 text-brand" />
                                </div>

                                <div className="mt-gd-4 space-y-gd-3">
                                  <label className="flex flex-col gap-1.5">
                                    <span className="gd-label text-ink">
                                      New email
                                    </span>
                                    <input
                                      type="email"
                                      value={emailForm.email}
                                      onChange={(e) =>
                                        setEmailForm((p) => ({
                                          ...p,
                                          email: e.target.value,
                                        }))
                                      }
                                      className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                                    />
                                  </label>

                                  {hasPasswordLocal ? (
                                    <label className="flex flex-col gap-1.5">
                                      <span className="gd-label text-ink">
                                        Current password
                                      </span>
                                      <input
                                        type="password"
                                        value={emailForm.password}
                                        onChange={(e) =>
                                          setEmailForm((p) => ({
                                            ...p,
                                            password: e.target.value,
                                          }))
                                        }
                                        className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                                      />
                                    </label>
                                  ) : null}

                                  {emailError ? (
                                    <p className="text-[13px] font-semibold text-red-500">
                                      {emailError}
                                    </p>
                                  ) : null}

                                  <Button
                                    type="button"
                                    variant="outline"
                                    className="mt-gd-2 h-10 w-full"
                                    disabled={emailBusy}
                                    onClick={handleChangeEmail}
                                  >
                                    {emailBusy ? 'Updating…' : 'Update email'}
                                  </Button>
                                </div>
                              </div>

                              {!hasPasswordLocal ? (
                                <div className="rounded-gd-lg border border-line bg-panel/70 p-gd-4">
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="gd-label text-ink">
                                        Create password
                                      </p>
                                      <p className="gd-body-sm mt-1 text-muted">
                                        You signed up with Google. Create a password
                                        to enable email login.
                                      </p>
                                    </div>
                                    <KeyRound className="mt-1 h-5 w-5 text-brand" />
                                  </div>

                                  <div className="mt-gd-4 space-y-gd-3">
                                    <label className="flex flex-col gap-1.5">
                                      <span className="gd-label text-ink">
                                        New password
                                      </span>
                                      <input
                                        type="password"
                                        value={passwordForm.newPassword}
                                        onChange={(e) =>
                                          setPasswordForm((p) => ({
                                            ...p,
                                            newPassword: e.target.value,
                                          }))
                                        }
                                        className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                                      />
                                    </label>

                                    <label className="flex flex-col gap-1.5">
                                      <span className="gd-label text-ink">
                                        Confirm password
                                      </span>
                                      <input
                                        type="password"
                                        value={passwordForm.confirmPassword}
                                        onChange={(e) =>
                                          setPasswordForm((p) => ({
                                            ...p,
                                            confirmPassword: e.target.value,
                                          }))
                                        }
                                        className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                                      />
                                    </label>

                                    {passwordError ? (
                                      <p className="text-[13px] font-semibold text-red-500">
                                        {passwordError}
                                      </p>
                                    ) : null}

                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="mt-gd-2 h-10 w-full"
                                      disabled={passwordBusy}
                                      onClick={handleChangeOrCreatePassword}
                                    >
                                      {passwordBusy
                                        ? 'Saving…'
                                        : 'Create password'}
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div className="rounded-gd-lg border border-line bg-panel/70 p-gd-4">
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="gd-label text-ink">
                                        Change password
                                      </p>
                                      <p className="gd-body-sm mt-1 text-muted">
                                        Use your old password, then enter the new one twice.
                                      </p>
                                    </div>
                                    <KeyRound className="mt-1 h-5 w-5 text-brand" />
                                  </div>

                                  <div className="mt-gd-4 space-y-gd-3">
                                    <label className="flex flex-col gap-1.5">
                                      <span className="gd-label text-ink">
                                        Old password
                                      </span>
                                      <input
                                        type="password"
                                        value={passwordForm.oldPassword}
                                        onChange={(e) =>
                                          setPasswordForm((p) => ({
                                            ...p,
                                            oldPassword: e.target.value,
                                          }))
                                        }
                                        className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                                      />
                                    </label>

                                    <label className="flex flex-col gap-1.5">
                                      <span className="gd-label text-ink">
                                        New password
                                      </span>
                                      <input
                                        type="password"
                                        value={passwordForm.newPassword}
                                        onChange={(e) =>
                                          setPasswordForm((p) => ({
                                            ...p,
                                            newPassword: e.target.value,
                                          }))
                                        }
                                        className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                                      />
                                    </label>

                                    <label className="flex flex-col gap-1.5">
                                      <span className="gd-label text-ink">
                                        Confirm new password
                                      </span>
                                      <input
                                        type="password"
                                        value={passwordForm.confirmPassword}
                                        onChange={(e) =>
                                          setPasswordForm((p) => ({
                                            ...p,
                                            confirmPassword: e.target.value,
                                          }))
                                        }
                                        className="h-11 rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand"
                                      />
                                    </label>

                                    {passwordError ? (
                                      <p className="text-[13px] font-semibold text-red-500">
                                        {passwordError}
                                      </p>
                                    ) : null}

                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="mt-gd-2 h-10 w-full"
                                      disabled={passwordBusy}
                                      onClick={handleChangeOrCreatePassword}
                                    >
                                      {passwordBusy
                                        ? 'Updating…'
                                        : 'Update password'}
                                    </Button>
                                  </div>
                                </div>
                              )}

                              {/* Passkey/2FA UI removed as requested */}
                            </div>
                          </div>

                          <div className="rounded-gd-xl border border-line bg-panel/60 p-gd-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="gd-caption font-semibold uppercase tracking-[0.12em] text-brand">
                                  Newsletter
                                </p>
                                <p className="gd-body-sm mt-1 text-muted">
                                  Get curated Nepal travel inspiration in your email.
                                </p>
                              </div>
                              <Mail className="mt-1 h-5 w-5 text-brand" />
                            </div>

                            <div className="mt-gd-4">
                              {newsletterStatus === 'done' ? (
                                <div className="rounded-gd-xl border border-line bg-surface p-gd-4">
                                  <div className="flex items-start gap-3">
                                    <ShieldCheck className="mt-0.5 h-5 w-5 text-brand" />
                                    <div>
                                      <p className="gd-h4 text-ink">
                                        Subscribed
                                      </p>
                                      <p className="gd-body-sm mt-1 text-muted">
                                        You are subscribed as{' '}
                                        <span className="font-semibold text-ink">
                                          {user?.email}
                                        </span>
                                      </p>
                                      <p className="gd-body-sm mt-1 text-muted">
                                        {newsletterMessage ||
                                          'Thanks for subscribing!'}
                                      </p>

                                      <div className="mt-gd-3">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          className="h-10 w-full"
                                          disabled={newsletterUnsubscribing}
                                          onClick={handleNewsletterUnsubscribe}
                                        >
                                          {newsletterUnsubscribing
                                            ? 'Unsubscribing…'
                                            : 'Unsubscribe'}
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    className="h-10 w-full"
                                    onClick={handleNewsletterSubscribe}
                                    disabled={newsletterStatus === 'sending'}
                                  >
                                    {newsletterStatus === 'sending'
                                      ? 'Subscribing…'
                                      : 'Subscribe'}
                                  </Button>
                                  {newsletterStatus === 'error' ? (
                                    <p className="gd-body-sm font-semibold text-red-500">
                                      {newsletterMessage || 'Could not subscribe.'}
                                    </p>
                                  ) : null}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-gd-4 flex flex-wrap items-center gap-2">
                      {activeTab === 'profile' ? (
                        <Button type="submit" disabled={saving}>
                          {saving ? 'Saving…' : 'Save changes'}
                        </Button>
                      ) : null}
                      <Button to="/" variant="outline">
                        Back home
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </Container>
      </main>
    </div>
  )
}
