import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { apiFetch } from '../../utils/api'
import {
  buildPrefsFromViews,
  getFrequentOthers,
  hasFrequentOtherVisits,
  recordListingView,
} from '../../utils/listingViews'

const TYPE_META = {
  hotel: {
    label: 'hotels',
    browseTo: '/hotels',
    to: (item) => `/hotels/${item.slug || item.id || item._id}`,
    meta: (item) =>
      item.destination
        ? `${item.destination} · NPR ${Number(item.pricePerNight || item.price || 0).toLocaleString()}/night`
        : `NPR ${Number(item.pricePerNight || item.price || 0).toLocaleString()}/night`,
  },
  destination: {
    label: 'destinations',
    browseTo: '/destinations',
    to: (item) => `/destinations/${item.slug || item.id || item._id}`,
    meta: (item) => item.region || item.province || item.category || 'Nepal',
  },
  guide: {
    label: 'guides',
    browseTo: '/guides',
    to: (item) => `/guides/${item.slug || item.id || item._id}`,
    meta: (item) =>
      item.specialization
        ? `${item.specialization} · NPR ${Number(item.dailyRate || item.price || 0).toLocaleString()}/day`
        : `NPR ${Number(item.dailyRate || item.price || 0).toLocaleString()}/day`,
  },
  activity: {
    label: 'activities',
    browseTo: '/activities',
    to: (item) => `/activities/${item.slug || item.id || item._id}`,
    meta: (item) =>
      `${item.category || 'Experience'} · NPR ${Number(item.price || 0).toLocaleString()}`,
  },
}

function isAiPowered(meta, item) {
  const provider = String(
    meta?.recommendationProvider || meta?.provider || item?.provider || ''
  ).toLowerCase()
  if (provider === 'gemini' || provider === 'python-ml' || provider === 'node-ml') {
    return true
  }
  return Boolean(item?.mlActive)
}

function sameAsCurrent(item, current) {
  if (!item || !current) return false
  const ids = [
    current._id,
    current.id,
    current.slug,
    current.destination,
  ]
    .filter(Boolean)
    .map(String)
  const itemIds = [
    item._id,
    item.id,
    item.slug,
    item.destination,
  ]
    .filter(Boolean)
    .map(String)
  return itemIds.some((id) => ids.includes(id))
}

function AiPickCard({ to, image, title, meta, score, explanation }) {
  return (
    <Link to={to} className="gd-freq-ai-card">
      <div className="gd-freq-ai-card-media">
        {image ? (
          <img src={image} alt="" loading="lazy" />
        ) : (
          <span className="gd-freq-ai-card-ph" />
        )}
      </div>
      <div className="gd-freq-ai-card-body">
        <div className="gd-freq-ai-card-top">
          <h4>{title}</h4>
          {score != null ? (
            <span className="gd-freq-ai-score">{Math.round(score)}%</span>
          ) : null}
        </div>
        {meta ? <p className="gd-freq-ai-meta">{meta}</p> : null}
        {explanation ? (
          <p className="gd-freq-ai-why">{explanation}</p>
        ) : null}
      </div>
    </Link>
  )
}

/**
 * Shows when the user has opened another listing of this type many times.
 * Pulls AI / ML recommendations shaped by that browse history.
 */
export default function FrequentlyVisitingAi({
  type,
  current,
  token,
  seedPrefs = {},
}) {
  const [picks, setPicks] = useState([])
  const [ready, setReady] = useState(false)

  const typeMeta = TYPE_META[type]
  const frequentNames = useMemo(() => {
    if (!current || !typeMeta) return []
    return getFrequentOthers(type, current, 3).map((r) => r.name).filter(Boolean)
  }, [type, current, typeMeta])

  useEffect(() => {
    if (!current || !typeMeta) return
    recordListingView(type, {
      id: current._id || current.id,
      _id: current._id,
      slug: current.slug || current.id,
      name: current.name,
      image: current.image,
      destination: current.destination || current.name,
      category: current.category,
      specialization: current.specialization,
      price: current.price || current.pricePerNight || current.dailyRate,
      pricePerNight: current.pricePerNight,
      dailyRate: current.dailyRate,
    })
  }, [
    type,
    typeMeta,
    current?._id,
    current?.id,
    current?.slug,
    current?.name,
  ])

  useEffect(() => {
    if (!current || !typeMeta) {
      setPicks([])
      setReady(false)
      return undefined
    }

    if (!hasFrequentOtherVisits(type, current)) {
      setPicks([])
      setReady(true)
      return undefined
    }

    let cancelled = false

    async function load() {
      const prefs = buildPrefsFromViews(type, current, seedPrefs)
      let items = []
      let aiMeta = null

      if (type === 'destination') {
        const { ok, data } = await apiFetch('/api/trips/recommend', {
          method: 'POST',
          token,
          body: prefs,
        })
        if (!ok || cancelled) return
        aiMeta = data?.aiMeta || null
        items = data?.recommendations || data?.destinations || []
      } else {
        const params = new URLSearchParams()
        Object.entries(prefs).forEach(([key, value]) => {
          if (value != null && value !== '') params.set(key, String(value))
        })
        const path =
          type === 'hotel'
            ? `/api/hotels/recommend?${params}`
            : type === 'guide'
              ? `/api/guides/recommend?${params}`
              : `/api/activities/recommend?${params}`
        const { ok, data } = await apiFetch(path, { token })
        if (!ok || cancelled) return
        aiMeta = data?.aiMeta || null
        items = data?.items || []
      }

      const others = items.filter((item) => !sameAsCurrent(item, current))
      const aiOnes = others.filter((item) => isAiPowered(aiMeta, item))
      const source = aiOnes.length > 0 ? aiOnes : others
      const mapped = source
        .slice(0, 4)
        .map((item) => {
          const dest = item.destinationDoc || item
          const slug = item.slug || dest.slug
          const name = item.name || dest.name
          const id = item._id || item.id || item.destination || slug
          return {
            key: String(id),
            to: typeMeta.to({ ...item, slug, id, _id: id }),
            image: item.image || dest.image,
            title: name,
            meta: typeMeta.meta({ ...item, ...dest }),
            score: item.score,
            explanation: item.explanation,
          }
        })

      if (!cancelled) {
        setPicks(mapped)
        setReady(true)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [
    type,
    typeMeta,
    current?._id,
    current?.id,
    current?.slug,
    token,
    seedPrefs?.destination,
    seedPrefs?.budget,
    seedPrefs?.travelStyle,
    seedPrefs?.category,
    seedPrefs?.specialization,
  ])

  if (!typeMeta || !ready || picks.length === 0) return null

  const hint =
    frequentNames.length > 0
      ? `Based on how often you open ${frequentNames.slice(0, 2).join(' & ')}`
      : `Based on ${typeMeta.label} you keep coming back to`

  return (
    <section
      className="gd-freq-ai"
      aria-label="Frequently Visiting using Our AI"
    >
      <header className="gd-freq-ai-head">
        <span>
          <Sparkles className="h-4 w-4" aria-hidden />
          Frequently Visiting using Our AI
        </span>
        <p>
          {hint}. Personal picks ranked by our recommendation models.
        </p>
      </header>
      <div
        className={`gd-freq-ai-grid ${
          picks.length === 1
            ? 'is-single'
            : picks.length === 3
              ? 'is-triple'
              : picks.length >= 4
                ? 'is-quad'
                : ''
        }`}
      >
        {picks.map((pick) => (
          <AiPickCard key={pick.key} {...pick} />
        ))}
      </div>
      <div className="gd-freq-ai-foot">
        <Link to={typeMeta.browseTo}>Browse all {typeMeta.label}</Link>
      </div>
    </section>
  )
}
