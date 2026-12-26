import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../../utils/api'
import { useUserLocation } from '../../context/LocationContext'
import { useLanguage } from '../../context/LanguageContext'

function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
  } catch {
    return ''
  }
}

function isValidTimeZone(timeZone) {
  if (!timeZone) return false
  try {
    Intl.DateTimeFormat(undefined, { timeZone })
    return true
  } catch {
    return false
  }
}

function zonedParts(now, timeZone, locale) {
  const zone = isValidTimeZone(timeZone) ? { timeZone } : {}
  return {
    dayName: now.toLocaleDateString(locale, { weekday: 'long', ...zone }),
    dayNum: now.toLocaleDateString(locale, { day: 'numeric', ...zone }),
    monthName: now.toLocaleDateString(locale, { month: 'long', ...zone }),
    time: now.toLocaleTimeString(locale, {
      hour: 'numeric',
      minute: '2-digit',
      ...zone,
    }),
  }
}

export default function DashboardDateBadge() {
  const { lat, lng, active } = useUserLocation()
  const { isNepali } = useLanguage()
  const [now, setNow] = useState(() => new Date())
  const [regionTimeZone, setRegionTimeZone] = useState('')
  const locale = isNepali ? 'ne-NP' : undefined

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadRegionTimeZone() {
      if (!active || lat == null || lng == null) {
        setRegionTimeZone('')
        return
      }
      const params = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
      })
      const { ok, data } = await apiFetch(`/api/weather?${params}`)
      if (cancelled) return
      const next = String(data?.timezone || '').trim()
      setRegionTimeZone(ok && next && next !== 'auto' ? next : '')
    }

    loadRegionTimeZone()
    return () => {
      cancelled = true
    }
  }, [active, lat, lng])

  const timeZone = regionTimeZone || browserTimeZone()
  const parts = useMemo(() => zonedParts(now, timeZone, locale), [now, timeZone, locale])

  return (
    <div className="gd-tdash-date-badge" title={timeZone || 'Today'}>
      <span className="gd-tdash-date-fg">
        <span className="gd-tdash-date-green">{parts.dayName}</span>
        <span className="gd-tdash-date-green">{parts.dayNum}</span>
        <span className="gd-tdash-date-blue">{parts.monthName}</span>
        <span className="gd-tdash-date-time">{parts.time}</span>
      </span>
    </div>
  )
}
