import { useCallback, useEffect, useState } from 'react'
import { BadgeCheck, Compass, Languages, MapPin, Wallet } from 'lucide-react'
import AvatarImage from '../ui/AvatarImage'
import Button from '../ui/Button'
import Select from '../ui/Select'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import GenerateListingCopyButton from '../ui/GenerateListingCopyButton'
import PlaceSearchField from '../ui/PlaceSearchField'

const SPECIALIZATIONS = [
  'Trekking',
  'Cultural',
  'Adventure',
  'Wildlife',
  'City',
  'Photography',
]

const emptyForm = {
  title: '',
  bio: '',
  specialization: 'Cultural',
  languages: '',
  dailyRate: '',
  experienceYears: '',
  location: '',
  meetingPointDefault: '',
}

function guideToForm(guide) {
  if (!guide) return { ...emptyForm }
  return {
    title: guide.title || '',
    bio: guide.bio || '',
    specialization: guide.specialization || 'Cultural',
    languages: Array.isArray(guide.languages)
      ? guide.languages.join(', ')
      : guide.languages || '',
    dailyRate: guide.dailyRate ?? '',
    experienceYears: guide.experienceYears ?? '',
    location: guide.location || '',
    meetingPointDefault: guide.meetingPointDefault || '',
  }
}

/**
 * Professional details for the public guide listing. Name and photo are not
 * editable here — they come from the account above so a guide has one identity.
 */
export default function GuideListingSection() {
  const { token, user } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/guide-manage/me', { token })
    if (ok) setForm(guideToForm(data?.guide || data))
    setLoading(false)
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  const setField = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    const { ok, data } = await apiFetch('/api/guide-manage/me', {
      method: 'PUT',
      token,
      body: {
        name: user?.name || '',
        image: user?.avatar || '',
        title: form.title.trim(),
        bio: form.bio,
        specialization: form.specialization,
        languages: String(form.languages || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        dailyRate: Number(form.dailyRate) || 0,
        experienceYears: Number(form.experienceYears) || 0,
        location: form.location.trim(),
        meetingPointDefault: form.meetingPointDefault.trim(),
      },
    })
    setSaving(false)
    if (!ok) {
      toast.error(data?.message || 'Could not save your guide listing')
      return
    }
    if (data?.guide) setForm(guideToForm(data.guide))
    toast.success(data?.message || 'Guide listing saved')
  }

  const labelClass = 'gd-label inline-flex items-center gap-1.5 text-ink'
  const inputClass =
    'h-11 w-full rounded-gd-lg border border-line px-3.5 outline-none focus:border-brand'

  if (loading) {
    return (
      <div className="rounded-gd-2xl border border-line bg-panel/70 p-gd-6 shadow-gd-card">
        <p className="gd-body-sm text-muted">Loading your guide listing…</p>
      </div>
    )
  }

  return (
    <form
      onSubmit={save}
      className="relative overflow-hidden rounded-gd-2xl border border-line bg-panel/70 p-gd-4 shadow-gd-card backdrop-blur-[2px] sm:p-gd-6"
    >
      <div className="pointer-events-none absolute -right-24 -top-24 h-52 w-52 rounded-full bg-gradient-to-br from-brand-soft/55 via-panel to-transparent blur-2xl" />

      <div className="relative space-y-gd-4">
        <div className="flex flex-wrap items-center gap-gd-3 rounded-gd-xl border border-line bg-surface p-gd-4">
          <AvatarImage
            src={user?.avatar}
            name={user?.name || 'Guide'}
            className="h-14 w-14 rounded-full border-4 border-brand-soft object-cover"
          />
          <div className="min-w-0">
            <p className="gd-body-sm font-bold text-ink">
              {user?.name || 'Your name'}
            </p>
            <p className="gd-caption mt-1 text-muted">
              Travellers see this name and photo. Change them in the Profile tab.
            </p>
          </div>
        </div>

        <div className="grid gap-gd-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className={labelClass}>
              <BadgeCheck className="h-3.5 w-3.5 text-brand" />
              Headline
            </span>
            <input
              value={form.title}
              onChange={setField('title')}
              placeholder="e.g. Licensed Trekking Guide"
              className={inputClass}
            />
          </label>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <span className={labelClass}>
                <Compass className="h-3.5 w-3.5 text-brand" />
                About you
              </span>
              <GenerateListingCopyButton
                entityType="guide"
                fields={['bio']}
                getDraft={() => ({
                  name: user?.name,
                  title: form.title,
                  bio: form.bio,
                  specialization: form.specialization,
                  languages: form.languages,
                  location: form.location,
                  experienceYears: form.experienceYears,
                  dailyRate: form.dailyRate,
                })}
                onApply={(copy) =>
                  setForm((prev) => ({
                    ...prev,
                    bio: copy.bio ?? prev.bio,
                  }))
                }
              />
            </div>
            <textarea
              rows={4}
              value={form.bio}
              onChange={setField('bio')}
              placeholder="Tell travellers about your experience and the trips you love to lead."
              className="w-full rounded-gd-lg border border-line px-3.5 py-2.5 gd-body-sm outline-none focus:border-brand"
            />
          </div>

          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>
              <Compass className="h-3.5 w-3.5 text-brand" />
              Specialization
            </span>
            <Select
              value={form.specialization}
              onChange={setField('specialization')}
              options={SPECIALIZATIONS.map((s) => ({ value: s, label: s }))}
              aria-label="Specialization"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>
              <MapPin className="h-3.5 w-3.5 text-brand" />
              Base location
            </span>
            <PlaceSearchField
              token={token}
              value={form.location}
              placeholder="e.g. Kathmandu"
              inputClassName={inputClass}
              onChange={(next) =>
                setForm((prev) => ({ ...prev, location: next }))
              }
            />
          </div>

          <label className="flex flex-col gap-1.5 sm:col-span-2">
            <span className={labelClass}>
              <Languages className="h-3.5 w-3.5 text-brand" />
              Languages (comma-separated)
            </span>
            <input
              value={form.languages}
              onChange={setField('languages')}
              placeholder="English, Nepali"
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>
              <Wallet className="h-3.5 w-3.5 text-brand" />
              Daily rate (NPR)
            </span>
            <input
              type="number"
              min="0"
              value={form.dailyRate}
              onChange={setField('dailyRate')}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>
              <BadgeCheck className="h-3.5 w-3.5 text-brand" />
              Experience (years)
            </span>
            <input
              type="number"
              min="0"
              value={form.experienceYears}
              onChange={setField('experienceYears')}
              className={inputClass}
            />
          </label>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className={labelClass}>
              <MapPin className="h-3.5 w-3.5 text-brand" />
              Default meeting point
            </span>
            <PlaceSearchField
              token={token}
              value={form.meetingPointDefault}
              placeholder="e.g. Thamel, Kathmandu"
              inputClassName={inputClass}
              onChange={(next) =>
                setForm((prev) => ({ ...prev, meetingPointDefault: next }))
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save listing'}
          </Button>
          <Button to="/guide" variant="outline">
            Back to dashboard
          </Button>
        </div>
      </div>
    </form>
  )
}
