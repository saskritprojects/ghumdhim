import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import {
  OpsImageField,
  OpsImageListField,
} from '../../components/ui/OpsImageField'
import GenerateListingCopyButton from '../../components/ui/GenerateListingCopyButton'

const emptyForm = {
  name: '',
  destination: '',
  location: '',
  description: '',
  about: '',
  image: '',
  amenities: '',
  gallery: '',
  latitude: '',
  longitude: '',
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
    description: hotel.description || '',
    about: hotel.about || '',
    image: hotel.image || '',
    amenities: Array.isArray(hotel.amenities)
      ? hotel.amenities.join(', ')
      : hotel.amenities || '',
    gallery: Array.isArray(hotel.gallery)
      ? hotel.gallery.join('\n')
      : hotel.gallery || '',
    latitude: hotel.latitude ?? '',
    longitude: hotel.longitude ?? '',
    pricePerNight: hotel.pricePerNight ?? '',
    stars: hotel.stars ?? 3,
    propertyType: hotel.propertyType || 'Hotel',
  }
}

export default function HotelProfilePage() {
  const { token } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState(emptyForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/hotel-manage/me', { token })
    if (ok) {
      setForm(hotelToForm(data?.hotel || data))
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
      description: form.description,
      about: form.about,
      image: form.image,
      amenities,
      gallery,
      latitude:
        form.latitude === '' || form.latitude == null
          ? undefined
          : Number(form.latitude),
      longitude:
        form.longitude === '' || form.longitude == null
          ? undefined
          : Number(form.longitude),
      pricePerNight: Number(form.pricePerNight) || 0,
      stars: Number(form.stars) || 3,
      propertyType: form.propertyType,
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
    toast.success('Hotel profile saved')
    if (data?.hotel) setForm(hotelToForm(data.hotel))
  }

  if (loading) {
    return (
      <div className="gd-htl-profile">
        <p className="gd-ops-empty">Loading property dossier…</p>
      </div>
    )
  }

  return (
    <div className="gd-htl-profile">
      <header className="gd-htl-profile-mast">
        <span>Property dossier</span>
        <h1>{form.name || 'Hotel profile'}</h1>
        <p>Identity, place, media and amenities for your public listing</p>
      </header>

      <form onSubmit={save} className="gd-htl-profile-grid">
        <section className="gd-htl-profile-band">
          <h2>Identity</h2>
          <label>
            Name
            <input required value={form.name} onChange={setField('name')} />
          </label>
          <div className="row3">
            <label>
              Property type
              <select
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
            <label>
              Stars
              <input
                type="number"
                min="1"
                max="5"
                value={form.stars}
                onChange={setField('stars')}
              />
            </label>
            <label>
              Price / night
              <input
                type="number"
                min="0"
                required
                value={form.pricePerNight}
                onChange={setField('pricePerNight')}
              />
            </label>
          </div>
          <label>
            Description
            <div className="gd-ai-gen-row">
              <GenerateListingCopyButton
                entityType="hotel"
                fields={['description', 'about', 'highlights']}
                getDraft={() => ({
                  name: form.name,
                  destination: form.destination,
                  location: form.location,
                  propertyType: form.propertyType,
                  stars: form.stars,
                  pricePerNight: form.pricePerNight,
                  amenities: form.amenities,
                  description: form.description,
                  about: form.about,
                })}
                onApply={(copy) =>
                  setForm((prev) => ({
                    ...prev,
                    description: copy.description ?? prev.description,
                    about: copy.about ?? prev.about,
                    amenities: Array.isArray(copy.highlights)
                      ? [
                          ...new Set([
                            ...String(prev.amenities || '')
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                            ...copy.highlights,
                          ]),
                        ].join(', ')
                      : prev.amenities,
                  }))
                }
              />
            </div>
            <textarea
              rows={3}
              value={form.description}
              onChange={setField('description')}
            />
          </label>
        </section>

        <section className="gd-htl-profile-band">
          <h2>Place</h2>
          <div className="row2">
            <label>
              Destination
              <input
                required
                value={form.destination}
                onChange={setField('destination')}
              />
            </label>
            <label>
              Location
              <input
                required
                value={form.location}
                onChange={setField('location')}
              />
            </label>
          </div>
          <div className="row2">
            <label>
              Latitude
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={setField('latitude')}
              />
            </label>
            <label>
              Longitude
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={setField('longitude')}
              />
            </label>
          </div>
          <label>
            About
            <textarea rows={4} value={form.about} onChange={setField('about')} />
          </label>
        </section>

        <section className="gd-htl-profile-band span2">
          <h2>Media</h2>
          <label>
            Cover image
            <OpsImageField
              label="Cover"
              token={token}
              value={form.image}
              onChange={(next) =>
                setForm((prev) => ({ ...prev, image: next }))
              }
            />
          </label>
          <label>
            Gallery
            <OpsImageListField
              token={token}
              values={galleryList}
              onChange={(next) =>
                setForm((prev) => ({ ...prev, gallery: next.join('\n') }))
              }
            />
          </label>
        </section>

        <section className="gd-htl-profile-band span2">
          <h2>Amenities</h2>
          <label>
            Comma-separated list
            <input
              value={form.amenities}
              onChange={setField('amenities')}
              placeholder="WiFi, Pool, Breakfast"
            />
          </label>
          {amenityChips.length ? (
            <div className="gd-htl-amenity-preview">
              {amenityChips.map((chip) => (
                <span key={chip}>{chip}</span>
              ))}
            </div>
          ) : null}
          <div style={{ marginTop: 14 }}>
            <button type="submit" className="gd-ops-btn" disabled={saving}>
              {saving ? 'Saving…' : 'Save dossier'}
            </button>
          </div>
        </section>
      </form>
    </div>
  )
}
