import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import {
  OpsImageField,
  OpsImageListField,
} from '../../components/ui/OpsImageField'
import GenerateListingCopyButton from '../../components/ui/GenerateListingCopyButton'
import PlaceSearchField from '../../components/ui/PlaceSearchField'
import CancellationPolicyEditor from '../../components/ui/CancellationPolicyEditor'
import {
  emptyPolicyForm,
  formToPolicy,
  policyToForm,
  validatePolicyForm,
} from '../../utils/cancellationPolicyForm'

const emptyForm = {
  name: '',
  destination: '',
  location: '',
  about: '',
  image: '',
  amenities: '',
  gallery: '',
  pricePerNight: '',
  stars: 3,
  propertyType: 'Hotel',
}

const PROPERTY_TYPES = [
  'Hotel',
  'Resort',
  'Boutique Hotel',
  'Guest House',
  'Homestay',
]

function hotelToForm(hotel) {
  if (!hotel) return { ...emptyForm }
  return {
    name: hotel.name || '',
    destination: hotel.destination || '',
    location: hotel.location || '',
    about: hotel.about || hotel.description || '',
    image: hotel.image || '',
    amenities: Array.isArray(hotel.amenities)
      ? hotel.amenities.join(', ')
      : hotel.amenities || '',
    gallery: Array.isArray(hotel.gallery)
      ? hotel.gallery.join('\n')
      : hotel.gallery || '',
    pricePerNight: hotel.pricePerNight ?? '',
    stars: hotel.stars ?? 3,
    propertyType: hotel.propertyType || 'Hotel',
  }
}

export default function HotelProfilePage() {
  const { token, refreshUser } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState(emptyForm)
  const [policy, setPolicy] = useState(emptyPolicyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/hotel-manage/me', { token })
    if (ok) {
      const hotel = data?.hotel || data
      setForm(hotelToForm(hotel))
      setPolicy(policyToForm(hotel?.cancellationPolicy))
    }
    setLoading(false)
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  const setField = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const amenityChips = useMemo(
    () =>
      String(form.amenities || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [form.amenities]
  )

  const galleryList = useMemo(
    () =>
      String(form.gallery || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    [form.gallery]
  )

  const save = async (e) => {
    e.preventDefault()
    const policyError = validatePolicyForm(policy)
    if (policyError) {
      toast.error(policyError)
      return
    }

    setSaving(true)
    const amenities = String(form.amenities || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const gallery = String(form.gallery || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

    const body = {
      name: form.name,
      destination: form.destination,
      location: form.location,
      description: form.about,
      about: form.about,
      image: form.image,
      amenities,
      gallery,
      pricePerNight: Number(form.pricePerNight) || 0,
      stars: Number(form.stars) || 3,
      propertyType: form.propertyType,
      cancellationPolicy: formToPolicy(policy),
    }

    const { ok, data } = await apiFetch('/api/hotel-manage/me', {
      method: 'PUT',
      token,
      body,
    })
    setSaving(false)
    if (!ok) {
      toast.error(data?.message || 'Could not save profile')
      return
    }
    toast.success('Hotel profile and policy saved')
    await refreshUser?.()
    if (data?.hotel) {
      setForm(hotelToForm(data.hotel))
      setPolicy(policyToForm(data.hotel.cancellationPolicy))
    }
  }

  if (loading) {
    return (
      <div className="gd-htl-profile">
        <p className="gd-htl-profile-loading">Loading hotel profile…</p>
      </div>
    )
  }

  return (
    <div className="gd-htl-profile">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Hotel profile</span>
          <h1>{form.name || 'Your hotel'}</h1>
          <p>
            Listing details, photos, amenities, and the cancellation policy
            guests see before they book.
          </p>
        </div>
      </header>

      <form onSubmit={save} className="gd-htl-profile-form">
        <section className="gd-htl-profile-card">
          <div className="gd-htl-profile-card-head">
            <h2>Identity</h2>
            <p>Name, type, rating, nightly rate, and public description.</p>
          </div>
          <label className="gd-htl-profile-field">
            Hotel name
            <input
              className="gd-htl-profile-input"
              required
              value={form.name}
              onChange={setField('name')}
            />
          </label>
          <div className="gd-htl-profile-row3">
            <label className="gd-htl-profile-field">
              Property type
              <select
                className="gd-htl-profile-select"
                value={form.propertyType}
                onChange={setField('propertyType')}
              >
                {PROPERTY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="gd-htl-profile-field">
              Stars
              <select
                className="gd-htl-profile-select"
                value={form.stars}
                onChange={setField('stars')}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} star{n === 1 ? '' : 's'}
                  </option>
                ))}
              </select>
            </label>
            <label className="gd-htl-profile-field">
              Price / night (NPR)
              <input
                className="gd-htl-profile-input"
                type="number"
                min="0"
                required
                value={form.pricePerNight}
                onChange={setField('pricePerNight')}
              />
            </label>
          </div>
          <div className="gd-htl-profile-about">
            <div className="gd-htl-profile-about-head">
              <span>About the hotel</span>
              <GenerateListingCopyButton
                entityType="hotel"
                fields={['about', 'description']}
                getDraft={() => ({
                  name: form.name,
                  destination: form.destination,
                  location: form.location,
                  propertyType: form.propertyType,
                  stars: form.stars,
                  amenities: form.amenities,
                  about: form.about,
                })}
                onApply={(copy) =>
                  setForm((prev) => ({
                    ...prev,
                    about: copy.about || copy.description || prev.about,
                  }))
                }
              />
            </div>
            <textarea
              className="gd-htl-profile-textarea"
              rows={6}
              value={form.about}
              onChange={setField('about')}
              placeholder="Describe the stay, neighbourhood, and what guests can expect."
            />
          </div>
        </section>

        <section className="gd-htl-profile-card">
          <div className="gd-htl-profile-card-head">
            <h2>Place</h2>
            <p>Destination and the street or neighbourhood guests search for.</p>
          </div>
          <div className="gd-htl-profile-row2">
            <label className="gd-htl-profile-field">
              Destination
              <input
                className="gd-htl-profile-input"
                required
                value={form.destination}
                onChange={setField('destination')}
                placeholder="Pokhara"
              />
            </label>
            <div className="gd-htl-profile-place">
              <span>Location</span>
              <PlaceSearchField
                token={token}
                value={form.location}
                placeholder="e.g. Lakeside, Pokhara"
                inputClassName="gd-htl-profile-place-input"
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, location: next }))
                }
              />
            </div>
          </div>
        </section>

        <section className="gd-htl-profile-card">
          <div className="gd-htl-profile-card-head">
            <h2>Media</h2>
            <p>Cover photo for search cards, plus extra gallery images.</p>
          </div>
          <div className="gd-htl-profile-media">
            <div className="gd-htl-profile-media-block">
              <span>Cover image</span>
              <OpsImageField
                label="Cover"
                token={token}
                value={form.image}
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, image: next }))
                }
              />
            </div>
            <div className="gd-htl-profile-media-block">
              <span>Gallery</span>
              <OpsImageListField
                token={token}
                values={galleryList}
                onChange={(next) =>
                  setForm((prev) => ({ ...prev, gallery: next.join('\n') }))
                }
              />
            </div>
          </div>
        </section>

        <section className="gd-htl-profile-card">
          <div className="gd-htl-profile-card-head">
            <h2>Amenities</h2>
            <p>Comma-separated list. Chips preview how they appear on the listing.</p>
          </div>
          <label className="gd-htl-profile-field">
            Amenities
            <input
              className="gd-htl-profile-input"
              value={form.amenities}
              onChange={setField('amenities')}
              placeholder="WiFi, Pool, Breakfast"
            />
          </label>
          {amenityChips.length ? (
            <div className="gd-htl-profile-amenities">
              {amenityChips.map((chip) => (
                <span key={chip}>{chip}</span>
              ))}
            </div>
          ) : (
            <p className="gd-htl-profile-hint">No amenities added yet.</p>
          )}
        </section>

        <section className="gd-htl-profile-card">
          <div className="gd-htl-profile-card-head">
            <h2>Cancellation policy</h2>
            <p>
              Edit free cancellation, each partial refund window, and the
              non-refundable cutoff. These rules apply to new bookings.
            </p>
          </div>
          <CancellationPolicyEditor
            prefix="gd-htl-profile-policy"
            value={policy}
            onChange={setPolicy}
          />
        </section>

        <div className="gd-htl-profile-save">
          <p>Saves the public listing and cancellation policy together.</p>
          <button type="submit" className="gd-ops-btn" disabled={saving}>
            {saving ? 'Saving…' : 'Save hotel profile'}
          </button>
        </div>
      </form>
    </div>
  )
}
