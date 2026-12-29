import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Wallet,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CloudSun,
  PartyPopper,
  Tent,
  Crown,
  Backpack,
  Scale,
  BedDouble,
  Bot,
  Check,
  RotateCcw,
  Mountain,
  Leaf,
  Landmark,
  Heart,
  Users,
  UserRound,
  MapPin,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import DateRangeCalendar, {
  monthNameFromDate,
  tripLengthDays,
} from '../components/plan/DateRangeCalendar'
import { useAuth } from '../context/AuthContext'
import { useAuthPrompt } from '../context/AuthPromptContext'
import { useToast } from '../context/ToastContext'
import { apiFetch, resolveApiUrl } from '../utils/api'
import { resolveMediaUrl } from '../utils/mediaUrl'
import logo from '../assets/ghumdhimlogo.png'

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

const STYLES = [
  {
    id: 'budget',
    label: 'Budget',
    hint: 'Affordable stays, local eats and value experiences',
    icon: Tent,
  },
  {
    id: 'backpacker',
    label: 'Backpacker',
    hint: 'Light packing, flexible plans and local routes',
    icon: Backpack,
  },
  {
    id: 'balanced',
    label: 'Balanced',
    hint: 'Mix of comfort, adventure and fair pricing',
    icon: Scale,
  },
  {
    id: 'comfort',
    label: 'Comfort',
    hint: 'Nice stays, smoother transfers and ease',
    icon: BedDouble,
  },
  {
    id: 'luxury',
    label: 'Luxury',
    hint: 'Top-tier stays, private guides and premium pace',
    icon: Crown,
  },
  {
    id: 'adventure',
    label: 'Adventure',
    hint: 'Trails, altitude and active days',
    icon: Mountain,
  },
  {
    id: 'nature',
    label: 'Nature',
    hint: 'Parks, wildlife and quieter landscapes',
    icon: Leaf,
  },
  {
    id: 'cultural',
    label: 'Cultural',
    hint: 'Heritage towns, crafts and local life',
    icon: Landmark,
  },
  {
    id: 'religious',
    label: 'Religious',
    hint: 'Temples, monasteries and pilgrimage stops',
    icon: Landmark,
  },
  {
    id: 'relaxation',
    label: 'Relaxation',
    hint: 'Slow days, spas and easy pacing',
    icon: Heart,
  },
  {
    id: 'romantic',
    label: 'Romantic',
    hint: 'Couples trips with scenic stays',
    icon: Heart,
  },
  {
    id: 'family',
    label: 'Family',
    hint: 'Kid-friendly routes and easier days',
    icon: Users,
  },
  {
    id: 'solo',
    label: 'Solo',
    hint: 'Independent travel with flexible plans',
    icon: UserRound,
  },
]

const STAGES = [
  {
    id: 'traveller',
    label: 'Traveller',
    num: '01',
    title: 'Who is travelling?',
    lead: 'Start with your travel details so we can personalize the best recommendations for you.',
    desc: 'Who is travelling? Travel style and party size',
    nextHint: 'Choose your travel dates.',
    continueLabel: 'Continue to Dates',
  },
  {
    id: 'dates',
    label: 'Dates',
    num: '02',
    title: 'When are you travelling?',
    lead: 'Pick your travel window — GhumDhim AI will choose the best destination.',
    desc: 'Travel dates — AI picks your destination',
    nextHint: 'Set your budget and travel interests.',
    continueLabel: 'Continue to Preferences',
  },
  {
    id: 'preferences',
    label: 'Preferences',
    num: '03',
    title: 'What do you prefer?',
    lead: 'Budget and interests steer every destination, stay, guide and activity match.',
    desc: 'Budget, interests and trip priorities',
    nextHint: 'Review AI matches for destinations, stays, guides and activities.',
    continueLabel: 'See Recommendations',
  },
  {
    id: 'recommendations',
    label: 'Recommendations',
    num: '04',
    title: 'Your recommendations',
    lead: 'AI-ranked destinations, stays, guides and activities for this trip.',
    desc: 'AI matches for destinations, stays, guides and activities',
    nextHint: 'Generate a day-by-day itinerary when you are ready.',
    continueLabel: 'Write itinerary',
  },
]

function MatchRow({ to, image, title, meta, score }) {
  return (
    <Link to={to} className="gd-rt-match">
      {image ? (
        <img src={image} alt="" loading="lazy" />
      ) : (
        <span className="gd-rt-match-ph" />
      )}
      <div className="min-w-0">
        <h4 className="truncate">{title}</h4>
        {meta ? <p className="truncate">{meta}</p> : null}
      </div>
      {score != null ? (
        <span className="gd-rt-score">{Math.round(score)}%</span>
      ) : null}
    </Link>
  )
}

function isAiPowered(meta, item) {
  const provider = String(
    meta?.recommendationProvider || meta?.provider || item?.provider || ''
  ).toLowerCase()
  if (provider === 'gemini' || provider === 'python-ml') return true
  return Boolean(item?.mlActive)
}

function AiSmartCard({ to, kind, image, title, meta, score, explanation }) {
  return (
    <Link to={to} className="gd-rt-ai-card">
      <div className="gd-rt-ai-card-media">
        {image ? (
          <img src={image} alt="" loading="lazy" />
        ) : (
          <span className="gd-rt-ai-card-ph" />
        )}
        <em>{kind}</em>
      </div>
      <div className="gd-rt-ai-card-body">
        <div className="gd-rt-ai-card-top">
          <h4>{title}</h4>
          {score != null ? (
            <span className="gd-rt-score">{Math.round(score)}%</span>
          ) : null}
        </div>
        {meta ? <p className="gd-rt-ai-card-meta">{meta}</p> : null}
        {explanation ? (
          <p className="gd-rt-ai-card-why">{explanation}</p>
        ) : null}
      </div>
    </Link>
  )
}

function partyCount(adults, children) {
  return Math.max(0, Number(adults) || 0) + Math.max(0, Number(children) || 0)
}

function splitTotal(split = {}) {
  return (
    (Number(split.accommodation) || 0) +
    (Number(split.transport) || 0) +
    (Number(split.food) || 0) +
    (Number(split.activity) || 0)
  )
}

function formatDateRange(startDate, endDate) {
  if (!startDate || !endDate) return 'Not set'
  const fmt = { month: 'short', day: 'numeric', year: 'numeric' }
  return `${startDate.toLocaleDateString(undefined, fmt)} – ${endDate.toLocaleDateString(undefined, fmt)}`
}

export default function PlanTripPage() {
  const { isAuthenticated, loading: authLoading, user, token, updateProfile } = useAuth()
  const { openAuthPrompt } = useAuthPrompt()
  const authPromptedRef = useRef(false)
  const toast = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    if (authLoading || isAuthenticated || authPromptedRef.current) return
    authPromptedRef.current = true
    openAuthPrompt({
      title: 'Log in to plan your trip',
      message: 'Sign in with a tourist account to build, generate, and save your personalized Nepal itinerary.',
    })
  }, [authLoading, isAuthenticated, openAuthPrompt])

  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [results, setResults] = useState([])
  const [searched, setSearched] = useState(false)
  const [savedTripId, setSavedTripId] = useState(null)
  const [feasibility, setFeasibility] = useState(null)
  const [festivals, setFestivals] = useState([])
  const [weather, setWeather] = useState(null)
  const [hotelRecs, setHotelRecs] = useState([])
  const [guideRecs, setGuideRecs] = useState([])
  const [activityRecs, setActivityRecs] = useState([])
  const [aiMeta, setAiMeta] = useState(null)
  const [locFinding, setLocFinding] = useState(false)
  const [locMatches, setLocMatches] = useState([])
  const [locMapped, setLocMapped] = useState('')
  const [locError, setLocError] = useState('')
  const [hotelAiMeta, setHotelAiMeta] = useState(null)
  const [guideAiMeta, setGuideAiMeta] = useState(null)
  const [activityAiMeta, setActivityAiMeta] = useState(null)

  const [startDate, setStartDate] = useState(null)
  const [endDate, setEndDate] = useState(null)

  const [destinations, setDestinations] = useState([])
  const [form, setForm] = useState({
    startingLocation: '',
    adults: '2',
    children: '0',
    budget: '',
    budgetPerPerson: '',
    budgetSplit: {
      accommodation: '',
      transport: '',
      food: '',
      activity: '',
    },
    destinationIds: [],
    interests: [],
    travelStyle: '',
  })

  const days = tripLengthDays(startDate, endDate)
  const month = monthNameFromDate(startDate)
  const stage = STAGES[step]
  const travellers = partyCount(form.adults, form.children)
  const splitSum = splitTotal(form.budgetSplit)
  const totalBudget = Math.max(
    Number(form.budget) || 0,
    (Number(form.budgetPerPerson) || 0) * travellers,
    splitSum
  )

  useEffect(() => {
    let cancelled = false
    async function loadDestinations() {
      const { ok, data } = await apiFetch('/api/destinations?limit=32&page=1')
      if (!cancelled && ok) setDestinations(data?.items || [])
    }
    loadDestinations()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadFestivals() {
      if (!startDate) return
      const from = new Date(startDate).toISOString()
      const to = (endDate || startDate).toISOString()
      const params = new URLSearchParams({ from, to })
      const { ok, data } = await apiFetch(`/api/festivals?${params}`)
      if (!cancelled && ok) setFestivals((data?.items || []).slice(0, 6))
    }
    loadFestivals()
    return () => {
      cancelled = true
    }
  }, [startDate, endDate])

  useEffect(() => {
    const top = results[0]
    const lat = top?.latitude
    const lng = top?.longitude
    if ((lat == null || lng == null) && !top?.name) {
      setWeather(null)
      return undefined
    }
    let cancelled = false
    async function loadWeather() {
      const params = new URLSearchParams()
      if (lat != null && lng != null) {
        params.set('lat', String(lat))
        params.set('lng', String(lng))
      }
      if (top?.name) params.set('place', top.name)
      const { ok, data } = await apiFetch(`/api/weather?${params}`)
      if (!cancelled && ok) setWeather(data)
    }
    loadWeather()
    return () => {
      cancelled = true
    }
  }, [results])

  const interestLabels = useMemo(
    () =>
      form.interests
        .map((id) => INTERESTS.find((item) => item.id === id)?.label)
        .filter(Boolean),
    [form.interests]
  )

  const toggleInterest = (id) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(id)
        ? prev.interests.filter((item) => item !== id)
        : [...prev.interests, id],
    }))
  }

  const findStartingLocation = async () => {
    const q = form.startingLocation.trim()
    if (!q) {
      setLocError('Enter a place name to search')
      setLocMatches([])
      setLocMapped('')
      return
    }
    setLocFinding(true)
    setLocError('')
    const { ok, data } = await apiFetch(
      `/api/weather/geocode?q=${encodeURIComponent(q)}`,
      { token }
    )
    setLocFinding(false)
    if (!ok) {
      setLocMatches([])
      setLocMapped('')
      setLocError(data?.message || 'Could not find that place')
      return
    }
    const items = data?.items || []
    setLocMatches(items)
    const best = data?.best || items[0]
    if (best?.name) {
      setForm((prev) => ({ ...prev, startingLocation: best.name }))
      setLocMapped(best.name)
    }
  }

  const planPayload = () => ({
    startingLocation: form.startingLocation.trim(),
    budget: totalBudget,
    budgetPerPerson: Number(form.budgetPerPerson) || 0,
    budgetSplit: {
      accommodation: Number(form.budgetSplit.accommodation) || 0,
      transport: Number(form.budgetSplit.transport) || 0,
      food: Number(form.budgetSplit.food) || 0,
      activity: Number(form.budgetSplit.activity) || 0,
    },
    days: days || 0,
    month,
    travellers,
    adults: Number(form.adults) || 0,
    children: Number(form.children) || 0,
    destinationIds: form.destinationIds,
    interests: form.interests,
    travelStyle: form.travelStyle || '',
    startDate: startDate?.toISOString?.() || undefined,
    endDate: endDate?.toISOString?.() || undefined,
  })

  const canContinueBasics =
    travellers >= 1 &&
    Number(form.adults) >= 1 &&
    Boolean(form.travelStyle) &&
    Boolean(form.startingLocation.trim())
  const canContinueDates = Boolean(startDate && endDate && days >= 1)
  const canContinueVibe = totalBudget >= 5000 && form.interests.length > 0

  const aiSmartPicks = useMemo(() => {
    const picks = []
    const destAi =
      aiMeta?.recommendationProvider === 'gemini' ||
      aiMeta?.mlActive ||
      results.some((r) => isAiPowered(aiMeta, r))

    if (destAi) {
      results.slice(0, 3).forEach((place) => {
        const dest = place.destinationDoc || place
        const slug = place.slug || dest.slug
        const name = place.name || dest.name
        picks.push({
          key: `dest-${place.destination || place.id || place._id || slug}`,
          kind: 'Destination',
          to: `/destinations/${slug || place.id}`,
          image: place.image || dest.image,
          title: name,
          meta: place.region || place.province || dest.region,
          score: place.score,
          explanation: place.explanation,
        })
      })
    }

    const pushList = (list, meta, kind, toFn, metaFn, limit = 2) => {
      if (!list?.length) return
      const aiItems = list.filter((item) => isAiPowered(meta, item))
      const source =
        aiItems.length > 0
          ? aiItems
          : meta?.provider === 'gemini'
            ? list.slice(0, limit)
            : []
      source.slice(0, limit).forEach((item) => {
        picks.push({
          key: `${kind}-${item._id || item.id}`,
          kind,
          to: toFn(item),
          image: item.image,
          title: item.name,
          meta: metaFn(item),
          score: item.score,
          explanation: item.explanation,
        })
      })
    }

    pushList(
      hotelRecs,
      hotelAiMeta,
      'Stay',
      (h) => `/hotels/${h.id || h.slug}`,
      (h) => `NPR ${Number(h.pricePerNight || 0).toLocaleString()}/night`
    )
    pushList(
      guideRecs,
      guideAiMeta,
      'Guide',
      (g) => `/guides/${g.id || g.slug}`,
      (g) => g.specialization || 'Local guide'
    )
    pushList(
      activityRecs,
      activityAiMeta,
      'Activity',
      (a) => `/activities/${a.id || a.slug}`,
      (a) =>
        `${a.category || 'Experience'} · NPR ${Number(a.price || 0).toLocaleString()}`
    )

    return picks.slice(0, 6)
  }, [
    results,
    hotelRecs,
    guideRecs,
    activityRecs,
    aiMeta,
    hotelAiMeta,
    guideAiMeta,
    activityAiMeta,
  ])

  const handleSubmit = async () => {
    if (!canContinueBasics || !canContinueDates || !canContinueVibe) {
      toast.info('Complete all planning steps first')
      return
    }
    setLoading(true)
    setSearched(true)
    setSavedTripId(null)
    setFeasibility(null)
    setAiMeta(null)
    setHotelAiMeta(null)
    setGuideAiMeta(null)
    setActivityAiMeta(null)
    setStep(3)
    try {
      if (isAuthenticated) {
        try {
          await updateProfile({
            interests: form.interests,
            travelStyle: form.travelStyle || undefined,
          })
        } catch {
          /* non-blocking */
        }
      }

      const { ok, data } = await apiFetch('/api/trips/recommend', {
        method: 'POST',
        token,
        body: planPayload(),
      })

      if (ok) {
        const items =
          data?.recommendations ||
          data?.destinations ||
          data?.items ||
          (Array.isArray(data) ? data : [])

        setResults(items)
        setFeasibility(data?.feasibility || null)
        setAiMeta(data?.aiMeta || null)
        const destName = items[0]?.name || items[0]?.slug || ''
        const destinationId =
          items[0]?.destination || items[0]?._id || items[0]?.id || ''
        const budget = totalBudget
        const interestsParam = form.interests.join(',')
        const [hotels, guides, activitiesRes] = await Promise.all([
          apiFetch(
            `/api/hotels/recommend?budget=${budget}&destination=${encodeURIComponent(destName)}&month=${encodeURIComponent(
              month
            )}&days=${encodeURIComponent(String(days))}&travellers=${encodeURIComponent(
              travellers
            )}&travelStyle=${encodeURIComponent(form.travelStyle || '')}`
          ),
          apiFetch(
            `/api/guides/recommend?budget=${budget}&month=${encodeURIComponent(
              month
            )}&days=${encodeURIComponent(String(days))}&travellers=${encodeURIComponent(
              travellers
            )}&destinationId=${encodeURIComponent(
              destinationId
            )}&interests=${encodeURIComponent(interestsParam)}`
          ),
          apiFetch(
            `/api/activities/recommend?budget=${budget}&destination=${encodeURIComponent(
              destName
            )}&month=${encodeURIComponent(month)}&days=${encodeURIComponent(
              String(days)
            )}&travellers=${encodeURIComponent(
              travellers
            )}&interests=${encodeURIComponent(interestsParam)}`
          ),
        ])
        setHotelRecs(hotels.ok ? hotels.data?.items || [] : [])
        setGuideRecs(guides.ok ? guides.data?.items || [] : [])
        setActivityRecs(activitiesRes.ok ? activitiesRes.data?.items || [] : [])
        setHotelAiMeta(hotels.ok ? hotels.data?.aiMeta || null : null)
        setGuideAiMeta(guides.ok ? guides.data?.aiMeta || null : null)
        setActivityAiMeta(
          activitiesRes.ok ? activitiesRes.data?.aiMeta || null : null
        )
        toast.success('Recommendations ready')
      } else {
        const destRes = await fetch(
          resolveApiUrl(
            `/api/destinations?limit=8&page=1&sort=popular&q=${encodeURIComponent(
              form.interests[0] || ''
            )}`
          )
        )
        const destData = await destRes.json()
        setResults(destData.items || [])
        setHotelRecs([])
        setGuideRecs([])
        setActivityRecs([])
        setAiMeta(null)
        setHotelAiMeta(null)
        setGuideAiMeta(null)
        setActivityAiMeta(null)
        toast.info('Showing destination matches (recommend API unavailable)')
      }
    } catch (err) {
      toast.error(err.message || 'Could not get recommendations')
      setResults([])
      setHotelRecs([])
      setGuideRecs([])
      setActivityRecs([])
      setAiMeta(null)
      setHotelAiMeta(null)
      setGuideAiMeta(null)
      setActivityAiMeta(null)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      openAuthPrompt({
        title: 'Log in to generate your trip',
        message: 'Sign in with a tourist account to generate and save your personalized Nepal itinerary.',
      })
      return
    }
    if (user?.role && user.role !== 'tourist') {
      toast.info('Only tourist accounts can save itineraries')
      return
    }
    setGenerating(true)
    try {
      const dayCount = Number(planPayload().days) || 5
      const maxPlaces = Math.max(1, Math.min(3, dayCount))
      const chosenIds = form.destinationIds
        .map(String)
        .filter((id) => id && String(id).match(/^[a-f\d]{24}$/i))
      const destinationIds = (
        chosenIds.length
          ? chosenIds
          : [
              ...new Set(
                results
                  .map((r) => r.destination || r._id || r.id)
                  .filter((id) => id && String(id).match(/^[a-f\d]{24}$/i))
                  .map(String)
              ),
            ]
      ).slice(0, maxPlaces)

      const { ok, data } = await apiFetch('/api/trips/generate', {
        method: 'POST',
        token,
        body: {
          ...planPayload(),
          destinationIds,
        },
      })
      if (!ok) {
        throw new Error(data?.message || 'Could not generate itinerary')
      }
      if (data?.feasibility) setFeasibility(data.feasibility)
      const trip = data?.trip || data
      const id = trip?.id || trip?._id
      setSavedTripId(id || null)
      toast.success(data?.message || 'Itinerary generated and saved')
      if (id) navigate(`/tourist/trips/${id}`)
    } catch (err) {
      toast.error(err.message || 'Generate failed')
    } finally {
      setGenerating(false)
    }
  }

  const goNext = () => {
    if (step === 0 && !canContinueBasics) {
      toast.info('Add a starting location, travellers and travel style')
      return
    }
    if (step === 1 && !canContinueDates) {
      toast.info('Pick your travel dates')
      return
    }
    if (step === 2) {
      if (!canContinueVibe) {
        toast.info('Set a budget and at least one interest')
        return
      }
      handleSubmit()
      return
    }
    setStep((s) => Math.min(3, s + 1))
  }

  const goBack = () => setStep((s) => Math.max(0, s - 1))

  const resetPlan = () => {
    setStep(0)
    setStartDate(null)
    setEndDate(null)
    setResults([])
    setSearched(false)
    setSavedTripId(null)
    setFeasibility(null)
    setHotelRecs([])
    setGuideRecs([])
    setActivityRecs([])
    setAiMeta(null)
    setLocFinding(false)
    setLocMatches([])
    setLocMapped('')
    setLocError('')
    setHotelAiMeta(null)
    setGuideAiMeta(null)
    setActivityAiMeta(null)
    setForm({
      startingLocation: '',
      adults: '2',
      children: '0',
      budget: '',
      budgetPerPerson: '',
      budgetSplit: {
        accommodation: '',
        transport: '',
        food: '',
        activity: '',
      },
      destinationIds: [],
      interests: [],
      travelStyle: '',
    })
  }

  const destLabel =
    form.destinationIds.length
      ? form.destinationIds
          .map(
            (id) =>
              destinations.find((place) => String(place._id) === String(id))
                ?.name
          )
          .filter(Boolean)
          .join(', ') || `${form.destinationIds.length} selected`
      : results[0]?.name || results[0]?.slug || 'AI will decide'

  const styleLabel =
    STYLES.find((s) => s.id === form.travelStyle)?.label || ''

  const travellerPrefLabel =
    travellers >= 1
      ? `${form.adults || 0} adult${Number(form.adults) === 1 ? '' : 's'}${
          Number(form.children) > 0
            ? `, ${form.children} child${Number(form.children) === 1 ? '' : 'ren'}`
            : ''
        }`
      : ''

  const stageDescriptions = useMemo(() => {
    const travellerBits = [travellerPrefLabel, styleLabel].filter(Boolean)
    const travellerDesc =
      travellerBits.length > 0
        ? travellerBits.join(' · ')
        : STAGES[0].desc

    const datesDesc =
      startDate && endDate
        ? `${formatDateRange(startDate, endDate)} · ${days} day${days === 1 ? '' : 's'}`
        : STAGES[1].desc

    const prefBits = []
    if (totalBudget) {
      prefBits.push(`NPR ${Number(totalBudget).toLocaleString()}`)
    }
    if (interestLabels.length) {
      prefBits.push(interestLabels.join(', '))
    }
    const prefsDesc =
      prefBits.length > 0 ? prefBits.join(' · ') : STAGES[2].desc

    const recDesc =
      searched && results[0]?.name
        ? `Top match: ${results[0].name}`
        : STAGES[3].desc

    return [travellerDesc, datesDesc, prefsDesc, recDesc]
  }, [
    travellerPrefLabel,
    styleLabel,
    startDate,
    endDate,
    days,
    totalBudget,
    interestLabels,
    searched,
    results,
  ])

  return (
    <div className="gd-pw-page gd-rt-page">
      <Navbar />

      <Container wide>
        <div className="gd-pw-shell">
          <nav className="gd-pw-top-steps" aria-label="Plan trip progress">
            {STAGES.map((s, i) => {
              const done = i < step || (i === 3 && searched)
              const active = i === step
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={i > step && !(i === 3 && searched)}
                  onClick={() => {
                    if (i <= step || (i === 3 && searched)) setStep(i)
                  }}
                  className={`gd-pw-top-step ${active ? 'is-active' : ''} ${done && !active ? 'is-done' : ''}`}
                >
                  <span>{s.num}</span>
                  {s.label}
                </button>
              )
            })}
          </nav>

          <div className="gd-pw-layout">
            <aside className="gd-pw-rail" aria-label="Planning steps">
              <div className="gd-pw-rail-brand">
                <img src={logo} alt="" className="gd-pw-rail-logo" />
                <div>
                  <strong>GhumDhim</strong>
                  <span>Plan Trip</span>
                </div>
              </div>
              <ol className="gd-pw-rail-steps">
                {STAGES.map((s, i) => {
                  const done = i < step || (i === 3 && searched)
                  const active = i === step
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        disabled={i > step && !(i === 3 && searched)}
                        onClick={() => {
                          if (i <= step || (i === 3 && searched)) setStep(i)
                        }}
                        className={`gd-pw-rail-step ${active ? 'is-active' : ''} ${done && !active ? 'is-done' : ''}`}
                      >
                        <span className="gd-pw-rail-num">
                          {done && !active ? <Check className="h-3.5 w-3.5" /> : s.num}
                        </span>
                        <span>
                          <strong>
                            {s.num} {s.label}
                          </strong>
                          <em className={stageDescriptions[i] !== s.desc ? 'is-pref' : ''}>
                            {stageDescriptions[i]}
                          </em>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </aside>

            <section className="gd-pw-main">
              {step < 3 ? (
                <div className="gd-pw-ai-banner" role="note">
                  <Bot className="h-5 w-5" />
                  <p>
                    GhumDhim AI will use your travel style, budget and preferences
                    to suggest the best destinations, hotels, activities and
                    packages for your trip.
                  </p>
                </div>
              ) : null}

              <div className="gd-pw-body">
                {step === 0 ? (
                  <div className="gd-pw-stack">
                    <div className="gd-pw-block">
                      <label className="gd-pw-label" htmlFor="pw-start">
                        1. Starting location
                      </label>
                      <div className="gd-pw-loc-wrap">
                        <div className="gd-pw-loc">
                          <MapPin className="gd-pw-loc-icon" />
                          <input
                            id="pw-start"
                            value={form.startingLocation}
                            onChange={(e) => {
                              setLocMapped('')
                              setLocMatches([])
                              setLocError('')
                              setForm((prev) => ({
                                ...prev,
                                startingLocation: e.target.value,
                              }))
                            }}
                            placeholder="e.g. Kathmandu"
                          />
                          <button
                            type="button"
                            disabled={locFinding}
                            onClick={findStartingLocation}
                          >
                            {locFinding ? 'Finding…' : 'Find on map'}
                          </button>
                        </div>
                        {locMapped ? (
                          <p className="gd-pw-loc-ok">Mapped to {locMapped}</p>
                        ) : null}
                        {locError ? (
                          <p className="gd-pw-loc-error">{locError}</p>
                        ) : null}
                        {locMatches.length > 1 ? (
                          <div className="gd-pw-loc-list">
                            {locMatches.map((match) => (
                              <button
                                type="button"
                                key={`${match.name}-${match.latitude}-${match.longitude}`}
                                onClick={() => {
                                  setForm((prev) => ({
                                    ...prev,
                                    startingLocation: match.name,
                                  }))
                                  setLocMapped(match.name)
                                  setLocMatches([])
                                }}
                              >
                                {match.name}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="gd-pw-block">
                      <p className="gd-pw-label">2. Who is travelling?</p>
                      <div className="gd-pw-party">
                        {[
                          { key: 'adults', label: 'Adults', min: 1 },
                          { key: 'children', label: 'Children', min: 0 },
                        ].map((row) => (
                          <div key={row.key} className="gd-pw-party-row">
                            <span>{row.label}</span>
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    [row.key]: String(
                                      Math.max(
                                        row.min,
                                        (Number(prev[row.key]) || 0) - 1
                                      )
                                    ),
                                  }))
                                }
                              >
                                −
                              </button>
                              <strong>{form[row.key]}</strong>
                              <button
                                type="button"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    [row.key]: String(
                                      Math.min(12, (Number(prev[row.key]) || 0) + 1)
                                    ),
                                  }))
                                }
                              >
                                +
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="gd-pw-block">
                      <p className="gd-pw-label">3. Travel style</p>
                      <div className="gd-pw-styles">
                        {STYLES.map(({ id, label, hint, icon: Icon }) => {
                          const on = form.travelStyle === id
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  travelStyle: id,
                                }))
                              }
                              className={`gd-pw-style ${on ? 'is-on' : ''}`}
                            >
                              {on ? (
                                <span className="gd-pw-check">
                                  <Check className="h-3 w-3" />
                                </span>
                              ) : null}
                              <Icon className="h-5 w-5" />
                              <strong>{label}</strong>
                              <small>{hint}</small>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}

                {step === 1 ? (
                  <div className="gd-pw-stack">
                    <div className="gd-pw-block">
                      <p className="gd-pw-label">1. Travel dates</p>
                      <p className="gd-pw-muted">
                        Select your travel dates. GhumDhim AI will choose the
                        best destination for these dates.
                      </p>
                      <DateRangeCalendar
                        startDate={startDate}
                        endDate={endDate}
                        onChange={({ startDate: s, endDate: e }) => {
                          setStartDate(s)
                          setEndDate(e)
                        }}
                      />
                    </div>

                    <div className="gd-pw-block">
                      <p className="gd-pw-label">2. Preferred destinations</p>
                      <p className="gd-pw-muted">
                        Optional. Leave empty and GhumDhim AI will choose from
                        your dates, budget and interests.
                      </p>
                      <div className="gd-pw-dest-grid">
                        {destinations.map((place) => {
                          const id = String(place._id || place.id)
                          const on = form.destinationIds.includes(id)
                          return (
                            <button
                              key={id}
                              type="button"
                              className={`gd-pw-dest ${on ? 'is-on' : ''}`}
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  destinationIds: on
                                    ? prev.destinationIds.filter((item) => item !== id)
                                    : [...prev.destinationIds, id].slice(0, 3),
                                }))
                              }
                            >
                              {place.image ? (
                                <img
                                  src={resolveMediaUrl(place.image)}
                                  alt=""
                                />
                              ) : (
                                <span className="gd-pw-dest-ph" />
                              )}
                              <span>
                                <b>{place.name}</b>
                                <em>{place.region || place.province || 'Nepal'}</em>
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      {festivals.length > 0 ? (
                        <div className="gd-pw-note">
                          <p>
                            <PartyPopper className="h-3.5 w-3.5" />
                            Festivals on these dates
                          </p>
                          <ul>
                            {festivals.slice(0, 3).map((f) => (
                              <li key={f._id || f.id || f.name}>
                                <span>{f.name}</span>
                                <span>
                                  {f.startDate
                                    ? new Date(f.startDate).toLocaleDateString()
                                    : ''}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {step === 2 ? (
                  <div className="gd-pw-stack">
                    <div className="gd-pw-block">
                      <label className="gd-pw-label" htmlFor="pw-budget">
                        1. Total budget (NPR)
                      </label>
                      <div className="gd-pw-budget">
                        <Wallet className="h-4 w-4" />
                        <input
                          id="pw-budget"
                          type="number"
                          min="5000"
                          step="1000"
                          value={form.budget}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              budget: e.target.value,
                            }))
                          }
                        />
                      </div>
                      <div className="gd-pw-chips">
                        {[25000, 50000, 80000, 120000, 200000].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                budget: String(n),
                              }))
                            }
                            className={`gd-pw-chip ${Number(form.budget) === n ? 'is-on' : ''}`}
                          >
                            NPR {n.toLocaleString()}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="gd-pw-block">
                      <label className="gd-pw-label" htmlFor="pw-budget-pp">
                        2. Budget per person (NPR)
                      </label>
                      <div className="gd-pw-budget">
                        <Wallet className="h-4 w-4" />
                        <input
                          id="pw-budget-pp"
                          type="number"
                          min="0"
                          step="500"
                          value={form.budgetPerPerson}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              budgetPerPerson: e.target.value,
                            }))
                          }
                          placeholder="Optional"
                        />
                      </div>
                    </div>
                    <div className="gd-pw-block">
                      <p className="gd-pw-label">3. Budget split (NPR)</p>
                      <div className="gd-pw-split">
                        {[
                          ['accommodation', 'Stay'],
                          ['transport', 'Transport'],
                          ['food', 'Food'],
                          ['activity', 'Activities'],
                        ].map(([key, label]) => (
                          <label key={key}>
                            <span>{label}</span>
                            <input
                              type="number"
                              min="0"
                              step="500"
                              value={form.budgetSplit[key]}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  budgetSplit: {
                                    ...prev.budgetSplit,
                                    [key]: e.target.value,
                                  },
                                }))
                              }
                              placeholder="0"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="gd-pw-block">
                      <p className="gd-pw-label">4. Interests</p>
                      <div className="gd-pw-chips">
                        {INTERESTS.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleInterest(item.id)}
                            className={`gd-pw-chip ${form.interests.includes(item.id) ? 'is-on' : ''}`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}

                {step === 3 ? (
                  <div className="gd-pw-board">
                    <section className="gd-pw-trip-summary" aria-label="Trip Summary">
                      <header className="gd-pw-trip-summary-head">
                        <h2>Trip Summary</h2>
                        <button type="button" onClick={resetPlan}>
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset
                        </button>
                      </header>
                      <dl className="gd-pw-trip-summary-grid">
                        <div>
                          <dt>Destination</dt>
                          <dd>{destLabel}</dd>
                        </div>
                        <div>
                          <dt>Travel dates</dt>
                          <dd>{formatDateRange(startDate, endDate)}</dd>
                        </div>
                        <div>
                          <dt>Duration</dt>
                          <dd>{days ? `${days} days` : 'Not set'}</dd>
                        </div>
                        <div>
                          <dt>Starting from</dt>
                          <dd>{form.startingLocation || 'Not set'}</dd>
                        </div>
                        <div>
                          <dt>Travellers</dt>
                          <dd>{travellerPrefLabel || 'Not set'}</dd>
                        </div>
                        <div>
                          <dt>Budget</dt>
                          <dd>
                            {totalBudget
                              ? `NPR ${Number(totalBudget).toLocaleString()}`
                              : 'Not set'}
                          </dd>
                        </div>
                        <div>
                          <dt>Travel style</dt>
                          <dd>{styleLabel || 'Not set'}</dd>
                        </div>
                        <div>
                          <dt>Main interests</dt>
                          <dd>{interestLabels.join(', ') || 'Not set'}</dd>
                        </div>
                      </dl>
                    </section>

                    {loading ? (
                      <div className="gd-pw-loading">
                        <Loader2 className="h-6 w-6 animate-spin" />
                        <p>Matching destinations and experiences…</p>
                      </div>
                    ) : null}

                    {!loading && searched ? (
                      <>
                        {feasibility ? (
                          <div
                            className={`gd-pw-note ${feasibility.feasible ? 'is-ok' : 'is-warn'}`}
                          >
                            <p>
                              <strong>
                                {feasibility.feasible
                                  ? 'Trip looks feasible'
                                  : 'Feasibility notes'}
                              </strong>
                            </p>
                            {(feasibility.issues || []).map((issue) => (
                              <p key={issue}>· {issue}</p>
                            ))}
                            {(feasibility.warnings || []).map((w) => (
                              <p key={w}>· {w}</p>
                            ))}
                          </div>
                        ) : null}

                        {(weather || festivals.length > 0) && (
                          <div className="gd-rt-facts">
                            {weather ? (
                              <div className="gd-rt-fact">
                                <span className="inline-flex items-center gap-1">
                                  <CloudSun className="h-3.5 w-3.5" />
                                  Weather
                                </span>
                                <strong>
                                  {weather.current?.temperature_2m != null
                                    ? `${weather.current.temperature_2m}°C`
                                    : '—'}
                                </strong>
                                <p className="mt-1 text-[11px] text-[var(--rt-muted,#64748b)]">
                                  {weather.label ? `${weather.label}. ` : ''}
                                  {weather.suggestion}
                                </p>
                              </div>
                            ) : null}
                            <div className="gd-rt-fact">
                              <span className="inline-flex items-center gap-1">
                                <PartyPopper className="h-3.5 w-3.5" />
                                Festivals
                              </span>
                              {festivals.length === 0 ? (
                                <p className="mt-2 text-[12px] text-[var(--rt-muted,#64748b)]">
                                  None listed
                                </p>
                              ) : (
                                <ul className="mt-2 space-y-0.5 text-[12px] font-semibold">
                                  {festivals.slice(0, 3).map((f) => (
                                    <li key={f._id || f.name}>{f.name}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        )}

                        {aiSmartPicks.length > 0 ? (
                          <section
                            className="gd-rt-ai-smart"
                            aria-label="AI Smart Recommendation"
                          >
                            <header className="gd-rt-ai-smart-head">
                              <span>
                                <Sparkles className="h-4 w-4" />
                                AI Smart Recommendation
                              </span>
                              <p>
                                Personal picks ranked by our recommendation
                                models and AI explanations.
                              </p>
                            </header>
                            <div className="gd-rt-ai-smart-grid">
                              {aiSmartPicks.map((pick) => (
                                <AiSmartCard key={pick.key} {...pick} />
                              ))}
                            </div>
                          </section>
                        ) : null}

                        <div className="gd-rt-lanes">
                          <div className="gd-rt-lane">
                            <h3>
                              Destinations
                              <Link to="/destinations">Browse</Link>
                            </h3>
                            {results.length === 0 ? (
                              <div className="gd-rt-note">
                                No matches yet. Try a different budget or
                                interest.
                              </div>
                            ) : (
                              results.map((place) => {
                                const dest = place.destinationDoc || place
                                const slug = place.slug || dest.slug
                                const name = place.name || dest.name
                                return (
                                  <MatchRow
                                    key={
                                      place.destination ||
                                      place.id ||
                                      place._id ||
                                      slug ||
                                      name
                                    }
                                    to={`/destinations/${slug || place.id}`}
                                    image={place.image || dest.image}
                                    title={name}
                                    meta={
                                      place.region ||
                                      place.province ||
                                      dest.region
                                    }
                                    score={place.score}
                                  />
                                )
                              })
                            )}
                          </div>

                          {hotelRecs.length > 0 ? (
                            <div className="gd-rt-lane">
                              <h3>Stays</h3>
                              {hotelRecs.map((h) => (
                                <MatchRow
                                  key={h._id || h.id}
                                  to={`/hotels/${h.id || h.slug}`}
                                  image={h.image}
                                  title={h.name}
                                  meta={`NPR ${Number(h.pricePerNight || 0).toLocaleString()}/night`}
                                  score={h.score}
                                />
                              ))}
                            </div>
                          ) : null}

                          {guideRecs.length > 0 ? (
                            <div className="gd-rt-lane">
                              <h3>Guides</h3>
                              {guideRecs.map((g) => (
                                <MatchRow
                                  key={g._id || g.id}
                                  to={`/guides/${g.id || g.slug}`}
                                  image={g.image}
                                  title={g.name}
                                  meta={g.specialization}
                                  score={g.score}
                                />
                              ))}
                            </div>
                          ) : null}

                          {activityRecs.length > 0 ? (
                            <div className="gd-rt-lane">
                              <h3>To do</h3>
                              {activityRecs.map((a) => (
                                <MatchRow
                                  key={a._id || a.id}
                                  to={`/activities/${a.id || a.slug}`}
                                  image={a.image}
                                  title={a.name}
                                  meta={`${a.category || ''} · NPR ${Number(a.price || 0).toLocaleString()}`}
                                  score={a.score}
                                />
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <footer className="gd-pw-foot">
                {step > 0 ? (
                  <button
                    type="button"
                    onClick={goBack}
                    className="gd-pw-btn gd-pw-btn-ghost"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                ) : (
                  <span />
                )}

                {step < 2 ? (
                  <button
                    type="button"
                    onClick={goNext}
                    className="gd-pw-btn gd-pw-btn-primary"
                  >
                    {stage.continueLabel}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : null}

                {step === 2 ? (
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={loading}
                    className="gd-pw-btn gd-pw-btn-primary"
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {loading ? 'Matching…' : stage.continueLabel}
                  </button>
                ) : null}

                {step === 3 && searched && results.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={generating}
                    className="gd-pw-btn gd-pw-btn-primary"
                  >
                    {generating ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    {generating ? 'Creating…' : 'Write itinerary'}
                  </button>
                ) : null}
              </footer>

              {!isAuthenticated && step === 3 ? (
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="gd-pw-login-hint"
                >
                  Log in to save itineraries
                </button>
              ) : null}
              {savedTripId ? (
                <Link
                  to={`/tourist/trips/${savedTripId}`}
                  className="gd-pw-login-hint is-link"
                >
                  Open saved trip
                </Link>
              ) : null}
            </section>
          </div>
        </div>
      </Container>
    </div>
  )
}
