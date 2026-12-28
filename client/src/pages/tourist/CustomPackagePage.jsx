import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch, resolveApiUrl } from '../../utils/api'

function listFrom(data, keys = ['items']) {
  if (!data) return []
  if (Array.isArray(data)) return data
  for (const k of keys) {
    if (Array.isArray(data[k])) return data[k]
  }
  return []
}

function idOf(item) {
  return String(item?._id || item?.id || '')
}

const STEPS = [
  { id: 'place', num: '01', label: 'Place' },
  { id: 'stay', num: '02', label: 'Stay' },
  { id: 'guide', num: '03', label: 'Guide' },
  { id: 'do', num: '04', label: 'Do' },
  { id: 'wrap', num: '05', label: 'Wrap' },
]

function PickCard({ item, selected, onClick, price }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`gd-kit-card ${selected ? 'is-on' : ''}`.trim()}
    >
      {item.image ? (
        <img src={item.image} alt="" loading="lazy" />
      ) : (
        <span className="gd-kit-ph" />
      )}
      <span className="gd-kit-card-body">
        <strong>{item.name}</strong>
        <em>{price}</em>
      </span>
    </button>
  )
}

export default function CustomPackagePage() {
  const { token } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [destinations, setDestinations] = useState([])
  const [hotels, setHotels] = useState([])
  const [guides, setGuides] = useState([])
  const [activities, setActivities] = useState([])
  const [saving, setSaving] = useState(false)
  const [wrap, setWrap] = useState(null)
  const [form, setForm] = useState({
    destinationId: '',
    hotelId: '',
    guideId: '',
    activityIds: [],
    days: '',
    travellers: '',
    budget: '',
    title: '',
    groupNotes: '',
  })

  useEffect(() => {
    async function loadDest() {
      const res = await fetch(resolveApiUrl('/api/destinations?limit=50&page=1'))
      const data = await res.json()
      setDestinations(listFrom(data, ['items', 'destinations']))
    }
    loadDest()
  }, [])

  const selectedDest = useMemo(
    () => destinations.find((d) => idOf(d) === String(form.destinationId)),
    [destinations, form.destinationId]
  )
  const selectedHotel = useMemo(
    () => hotels.find((h) => idOf(h) === String(form.hotelId)),
    [hotels, form.hotelId]
  )
  const selectedGuide = useMemo(
    () => guides.find((g) => idOf(g) === String(form.guideId)),
    [guides, form.guideId]
  )
  const selectedActs = useMemo(
    () =>
      activities.filter((a) => form.activityIds.includes(idOf(a))),
    [activities, form.activityIds]
  )

  useEffect(() => {
    if (!form.destinationId || !selectedDest?.name) {
      setHotels([])
      setGuides([])
      setActivities([])
      return undefined
    }
    let cancelled = false
    async function loadRelated() {
      const q = encodeURIComponent(selectedDest.name)
      const [h, g, a] = await Promise.all([
        fetch(resolveApiUrl(`/api/hotels?destination=${q}&limit=20`)).then((r) => r.json()),
        fetch(resolveApiUrl(`/api/guides?limit=20`)).then((r) => r.json()),
        fetch(resolveApiUrl(`/api/activities?destination=${q}&limit=30`)).then((r) =>
          r.json()
        ),
      ])
      if (cancelled) return
      setHotels(listFrom(h, ['items', 'hotels']))
      setGuides(listFrom(g, ['items', 'guides']))
      setActivities(listFrom(a, ['items', 'activities']))
    }
    loadRelated()
    return () => {
      cancelled = true
    }
  }, [form.destinationId, selectedDest?.name])

  const toggleActivity = (id) => {
    setForm((prev) => ({
      ...prev,
      activityIds: prev.activityIds.includes(id)
        ? prev.activityIds.filter((x) => x !== id)
        : [...prev.activityIds, id],
    }))
  }

  const days = Number(form.days) || 0
  const hotelNight = selectedHotel?.pricePerNight || 0
  const guideDay = selectedGuide?.pricePerDay || selectedGuide?.dailyRate || 0
  const activityCost = selectedActs.reduce((s, a) => s + (a.price || 0), 0)
  const estimate = hotelNight * days + guideDay * days + activityCost
  const overBudget =
    Number(form.budget) > 0 && estimate > Number(form.budget)

  const heads = [
    {
      title: 'Where are you going?',
      lead: 'Pick a destination. Stays and activities load from there.',
    },
    {
      title: 'Where will you sleep?',
      lead: 'Optional — skip if you already have a stay.',
    },
    {
      title: 'Who shows you around?',
      lead: 'Optional — add a local guide for the trip length.',
    },
    {
      title: 'What will you do?',
      lead: 'Select as many activities as you like.',
    },
    {
      title: 'Wrap the kit',
      lead: 'Days, party size, budget, and a name for this draft.',
    },
  ]

  const goNext = () => {
    if (step === 0 && !form.destinationId) {
      toast.info('Pick a destination first')
      return
    }
    setStep((s) => Math.min(4, s + 1))
  }

  const save = async (e) => {
    e.preventDefault()
    if (!form.destinationId) {
      toast.error('Pick a destination')
      setStep(0)
      return
    }
    setSaving(true)
    setWrap({ left: 5 })
    const started = Date.now()
    const tick = window.setInterval(() => {
      const left = Math.max(0, 5 - Math.floor((Date.now() - started) / 1000))
      setWrap({ left })
    }, 200)

    const { ok, data } = await apiFetch('/api/trips/custom', {
      method: 'POST',
      token,
      body: {
        destinationId: form.destinationId,
        hotelId: form.hotelId || undefined,
        guideId: form.guideId || undefined,
        activityIds: form.activityIds,
        days: Number(form.days),
        travellers: Number(form.travellers),
        budget: Number(form.budget),
        title: form.title || undefined,
        groupNotes: form.groupNotes,
      },
    })

    if (!ok) {
      window.clearInterval(tick)
      setWrap(null)
      setSaving(false)
      toast.error(data?.message || 'Could not save package')
      return
    }

    const remain = Math.max(0, 5000 - (Date.now() - started))
    if (remain > 0) {
      await new Promise((r) => window.setTimeout(r, remain))
    }
    window.clearInterval(tick)
    setWrap({ left: 0 })
    setSaving(false)

    const trip = data?.trip
    const id = trip?._id || trip?.id
    toast.success(data?.message || 'Custom package saved')
    if (id) navigate(`/tourist/trips/${id}`)
    else setWrap(null)
  }

  return (
    <div className="gd-kit">
      {wrap ? (
        <div className="gd-kit-wrap" role="status" aria-live="polite">
          <div className="gd-kit-wrap-card">
            <span>Wrapping kit</span>
            <h2>Redirecting to your trip</h2>
            <p>
              {wrap.left > 0
                ? `Hold on — opening your itinerary in ${wrap.left} second${
                    wrap.left === 1 ? '' : 's'
                  }.`
                : 'Opening your itinerary now…'}
            </p>
            <div className="gd-kit-wrap-bar" aria-hidden="true">
              <i style={{ width: `${((5 - wrap.left) / 5) * 100}%` }} />
            </div>
          </div>
        </div>
      ) : null}
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Build your own</span>
          <h1>Custom package kit</h1>
          <p>Assemble a destination, stay, guide, and activities — then save as a draft trip.</p>
        </div>
      </header>

      <div className="gd-kit-steps">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={`gd-kit-step ${i === step ? 'is-on' : ''}`.trim()}
            onClick={() => {
              if (i > 0 && !form.destinationId) {
                toast.info('Pick a destination first')
                return
              }
              setStep(i)
            }}
          >
            <b>{s.num}</b>
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={save} className="gd-kit-layout">
        <div className="gd-kit-canvas">
          <div className="gd-kit-canvas-head">
            <h2>{heads[step].title}</h2>
            <p>{heads[step].lead}</p>
          </div>

          <div className="gd-kit-canvas-body">
            {step === 0 ? (
              destinations.length === 0 ? (
                <p className="gd-kit-hint">Loading destinations…</p>
              ) : (
                <div className="gd-kit-picks">
                  {destinations.map((d) => (
                    <PickCard
                      key={idOf(d)}
                      item={d}
                      selected={form.destinationId === idOf(d)}
                      price={d.region || d.province || 'Nepal'}
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          destinationId: idOf(d),
                          hotelId: '',
                          activityIds: [],
                        }))
                      }
                    />
                  ))}
                </div>
              )
            ) : null}

            {step === 1 ? (
              <div className="gd-kit-picks">
                <button
                  type="button"
                  className={`gd-kit-skip ${!form.hotelId ? 'is-on' : ''}`.trim()}
                  onClick={() => setForm((p) => ({ ...p, hotelId: '' }))}
                >
                  No hotel — I&apos;ll arrange stay
                </button>
                {hotels.length === 0 ? (
                  <p className="gd-kit-hint">No hotels listed for this place.</p>
                ) : (
                  hotels.map((h) => (
                    <PickCard
                      key={idOf(h)}
                      item={h}
                      selected={form.hotelId === idOf(h)}
                      price={`NPR ${Number(h.pricePerNight || 0).toLocaleString()}/night`}
                      onClick={() =>
                        setForm((p) => ({ ...p, hotelId: idOf(h) }))
                      }
                    />
                  ))
                )}
              </div>
            ) : null}

            {step === 2 ? (
              <div className="gd-kit-picks">
                <button
                  type="button"
                  className={`gd-kit-skip ${!form.guideId ? 'is-on' : ''}`.trim()}
                  onClick={() => setForm((p) => ({ ...p, guideId: '' }))}
                >
                  No guide — self-guided
                </button>
                {guides.length === 0 ? (
                  <p className="gd-kit-hint">No guides listed yet.</p>
                ) : (
                  guides.map((g) => (
                    <PickCard
                      key={idOf(g)}
                      item={g}
                      selected={form.guideId === idOf(g)}
                      price={
                        Number(g.pricePerDay || g.dailyRate) > 0
                          ? `NPR ${Number(g.pricePerDay || g.dailyRate).toLocaleString()}/day`
                          : 'Rate not listed'
                      }
                      onClick={() =>
                        setForm((p) => ({ ...p, guideId: idOf(g) }))
                      }
                    />
                  ))
                )}
              </div>
            ) : null}

            {step === 3 ? (
              activities.length === 0 ? (
                <p className="gd-kit-hint">
                  No activities listed for this destination.
                </p>
              ) : (
                <div className="gd-kit-picks">
                  {activities.map((a) => (
                    <PickCard
                      key={idOf(a)}
                      item={a}
                      selected={form.activityIds.includes(idOf(a))}
                      price={`NPR ${Number(a.price || 0).toLocaleString()}`}
                      onClick={() => toggleActivity(idOf(a))}
                    />
                  ))}
                </div>
              )
            ) : null}

            {step === 4 ? (
              <div className="space-y-4">
                <div className="gd-kit-fields">
                  <label className="gd-kit-field">
                    <span>Days</span>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={form.days}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, days: e.target.value }))
                      }
                    />
                  </label>
                  <label className="gd-kit-field">
                    <span>Travellers</span>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={form.travellers}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, travellers: e.target.value }))
                      }
                    />
                  </label>
                  <label className="gd-kit-field">
                    <span>Budget (NPR)</span>
                    <input
                      type="number"
                      min="0"
                      value={form.budget}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, budget: e.target.value }))
                      }
                    />
                  </label>
                </div>
                <label className="gd-kit-field">
                  <span>Title (optional)</span>
                  <input
                    value={form.title}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="e.g. Friends trip to Pokhara"
                  />
                </label>
                <label className="gd-kit-field">
                  <span>Group notes</span>
                  <textarea
                    rows={4}
                    value={form.groupNotes}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, groupNotes: e.target.value }))
                    }
                    placeholder="Shared plans, dietary needs, meetup times…"
                  />
                </label>
              </div>
            ) : null}
          </div>

          <div className="gd-kit-canvas-foot">
            {step > 0 ? (
              <button
                type="button"
                className="gd-kit-ghost"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <span />
            )}
            {step < 4 ? (
              <button type="button" className="gd-kit-cta" onClick={goNext}>
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button type="submit" className="gd-kit-cta" disabled={saving}>
                {saving ? 'Wrapping…' : 'Save custom package'}
              </button>
            )}
          </div>
        </div>

        <aside className="gd-kit-receipt">
          <div className="gd-kit-receipt-top">
            <span>Kit receipt</span>
            <h3>{form.title || selectedDest?.name || 'Untitled kit'}</h3>
          </div>
          <dl>
            <div>
              <dt>Place</dt>
              <dd>{selectedDest?.name || '—'}</dd>
            </div>
            <div>
              <dt>Stay</dt>
              <dd>{selectedHotel?.name || 'None'}</dd>
            </div>
            <div>
              <dt>Guide</dt>
              <dd>{selectedGuide?.name || 'None'}</dd>
            </div>
            <div>
              <dt>Activities</dt>
              <dd>{form.activityIds.length}</dd>
            </div>
            <div>
              <dt>Days · party</dt>
              <dd>
                {form.days} · {form.travellers}
              </dd>
            </div>
            <div>
              <dt>Stay cost</dt>
              <dd>NPR {(hotelNight * days).toLocaleString()}</dd>
            </div>
            <div>
              <dt>Guide cost</dt>
              <dd>NPR {(guideDay * days).toLocaleString()}</dd>
            </div>
            <div>
              <dt>Activities</dt>
              <dd>NPR {activityCost.toLocaleString()}</dd>
            </div>
          </dl>
          <div className="gd-kit-total">
            <span>Rough estimate</span>
            <strong>NPR {estimate.toLocaleString()}</strong>
            <small>
              Budget NPR {Number(form.budget || 0).toLocaleString()}
              {overBudget ? ' · over budget' : ''}
            </small>
          </div>
        </aside>
      </form>
    </div>
  )
}
