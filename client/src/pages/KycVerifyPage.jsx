import { useCallback, useEffect, useMemo, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { apiFetch } from '../utils/api'
import ImageInput from '../components/ui/ImageInput'

function kycCopy(role) {
  if (role === 'hotel') {
    return {
      prefix: 'gd-htl-kyc',
      secondLabel: 'Hotel PAN photo',
      secondHint: 'Upload a clear photo of the hotel PAN document.',
      features: [
        'Show your hotel in public search and destination pages',
        'Add and manage room inventory',
        'Receive and manage guest bookings',
        'Publish room offers',
      ],
    }
  }
  if (role === 'activity') {
    return {
      prefix: 'gd-prov-kyc',
      secondLabel: 'Activity PAN photo',
      secondHint: 'Upload a clear photo of the activity business PAN document.',
      features: [
        'Show your activities and packages in the public catalog',
        'Add and manage activities and packages',
        'Receive and manage traveller bookings',
      ],
    }
  }
  return {
    prefix: 'gd-guide-kyc',
    secondLabel: 'Guide PAN or guide card photo',
    secondHint: 'Upload a clear photo of your guide PAN or guide card.',
    features: [
      'Show your guide profile in public search',
      'Receive and manage traveller booking requests',
      'Publish availability for trips',
    ],
  }
}

export default function KycVerifyPage() {
  const { token, user, refreshUser } = useAuth()
  const toast = useToast()
  const copy = useMemo(() => kycCopy(user?.role), [user?.role])
  const prefix = copy.prefix
  const [citizenship, setCitizenship] = useState('')
  const [business, setBusiness] = useState('')
  const [status, setStatus] = useState(user?.verificationStatus || 'none')
  const [submittedAt, setSubmittedAt] = useState(user?.kycSubmittedAt || null)
  const [rejectNote, setRejectNote] = useState(user?.verificationNotes || '')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const submitted = Boolean(submittedAt) || Boolean(citizenship && business)
  const locked =
    status === 'verified' || (status === 'pending' && submitted)
  const submitLabel =
    status === 'verified'
      ? 'KYC Verified'
      : locked
        ? 'Submitted'
        : saving
          ? 'Submitting…'
          : 'Submit KYC Verify'

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/auth/kyc', { token })
    setLoading(false)
    if (!ok) {
      toast.error(data?.message || 'Could not load KYC Verify')
      return
    }
    setCitizenship(data?.kyc?.kycCitizenshipPhoto || '')
    setBusiness(data?.kyc?.kycBusinessPhoto || '')
    setStatus(data?.verificationStatus || user?.verificationStatus || 'none')
    setSubmittedAt(data?.kyc?.kycSubmittedAt || user?.kycSubmittedAt || null)
    setRejectNote(data?.verificationNotes || user?.verificationNotes || '')
  }, [
    token,
    toast,
    user?.role,
    user?.verificationStatus,
    user?.kycSubmittedAt,
    user?.verificationNotes,
  ])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (user?.verificationStatus) setStatus(user.verificationStatus)
    if (user?.kycSubmittedAt) setSubmittedAt(user.kycSubmittedAt)
    setRejectNote(user?.verificationNotes || '')
  }, [user?.verificationStatus, user?.kycSubmittedAt, user?.verificationNotes])

  const save = async (e) => {
    e.preventDefault()
    if (locked) return
    if (!citizenship) {
      toast.error('Upload a photo of your citizenship document')
      return
    }
    if (!business) {
      toast.error(`Upload the ${copy.secondLabel.toLowerCase()}`)
      return
    }
    setSaving(true)
    const { ok, data } = await apiFetch('/api/auth/kyc', {
      method: 'PUT',
      token,
      body: {
        kycCitizenshipPhoto: citizenship,
        kycBusinessPhoto: business,
        kycBusinessDocType: 'pan',
      },
    })
    setSaving(false)
    if (!ok) {
      toast.error(data?.message || 'Could not submit KYC Verify')
      return
    }
    toast.success(data?.message || 'KYC documents submitted')
    setStatus(data?.user?.verificationStatus || 'pending')
    setSubmittedAt(data?.kyc?.kycSubmittedAt || data?.user?.kycSubmittedAt || new Date().toISOString())
    setRejectNote('')
    await refreshUser?.()
  }

  return (
    <div className={prefix}>
      <header className={`${prefix}-mast`}>
        <h1>KYC Verify</h1>
        <p>
          Upload two document photos: citizenship, and the business document for
          your provider type. Admin reviews these before verification.
        </p>
        <p className={`${prefix}-after-lead`}>After verifying KYC you can:</p>
        {copy.features.map((item, index) => (
          <p key={item}>
            {index + 1}. {item}
          </p>
        ))}
      </header>

      {loading ? (
        <p className={`${prefix}-loading`}>Loading KYC Verify…</p>
      ) : (
        <form className={`${prefix}-form`} onSubmit={save}>
          <div className={`${prefix}-status-block`}>
            <p className={`${prefix}-status`}>
              <ShieldCheck size={18} />
              Account status:{' '}
              {status === 'none'
                ? 'KYC not submitted'
                : status === 'pending'
                  ? 'Pending admin review'
                  : status}
            </p>
            {status === 'rejected' ? (
              <p className={`${prefix}-reason`}>Reason: {rejectNote}</p>
            ) : null}
          </div>

          <div className={`${prefix}-docs`}>
            <section className={`${prefix}-card`}>
              <h2>Citizenship photo</h2>
              <p>Upload a clear photo of your citizenship document.</p>
              <ImageInput
                label="Citizenship"
                value={citizenship}
                onChange={setCitizenship}
                token={token}
                disabled={locked}
                previewClassName={`${prefix}-preview`}
              />
            </section>

            <section className={`${prefix}-card`}>
              <h2>{copy.secondLabel}</h2>
              <p>{copy.secondHint}</p>
              <ImageInput
                label={copy.secondLabel}
                value={business}
                onChange={setBusiness}
                token={token}
                disabled={locked}
                previewClassName={`${prefix}-preview`}
              />
            </section>
          </div>

          <button
            type="submit"
            className={`${prefix}-save`}
            disabled={saving || locked}
          >
            {submitLabel}
          </button>
        </form>
      )}
    </div>
  )
}
