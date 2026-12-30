import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import SectionHeader from './SectionHeader'
import { useLanguage } from '../../context/LanguageContext'
import { resolveApiUrl } from '../../utils/api'
import { resolveMediaUrl } from '../../utils/mediaUrl'

const AUTO_SLIDE_MS = 3200
const DRAG_THRESHOLD_PX = 6

export default function PopularDestinations() {
  const { t } = useLanguage()
  const [destinations, setDestinations] = useState([])
  const [isDragging, setIsDragging] = useState(false)
  const scrollerRef = useRef(null)
  const dragStateRef = useRef({ active: false, startX: 0, startScrollLeft: 0, moved: false })
  const didDragRef = useRef(false)
  const pausedRef = useRef(false)
  const resumeTimerRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    fetch(resolveApiUrl('/api/destinations/popular'), { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length) {
          setDestinations(data)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (destinations.length <= 1) return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined

    const id = window.setInterval(() => {
      const el = scrollerRef.current
      if (!el || pausedRef.current || dragStateRef.current.active) return

      const maxScroll = el.scrollWidth - el.clientWidth
      if (maxScroll <= 4) return

      const firstCard = el.querySelector('.gd-destination-card')
      const gap = parseFloat(window.getComputedStyle(el).columnGap || window.getComputedStyle(el).gap) || 16
      const step = firstCard ? firstCard.getBoundingClientRect().width + gap : 236

      if (el.scrollLeft >= maxScroll - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' })
      } else {
        el.scrollBy({ left: step, behavior: 'smooth' })
      }
    }, AUTO_SLIDE_MS)

    return () => window.clearInterval(id)
  }, [destinations.length])

  useEffect(() => {
    const handleMouseMove = (e) => {
      const drag = dragStateRef.current
      const el = scrollerRef.current
      if (!drag.active || !el) return

      const dx = e.clientX - drag.startX
      if (!drag.moved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
        drag.moved = true
        setIsDragging(true)
      }
      if (drag.moved) {
        el.scrollLeft = drag.startScrollLeft - dx
      }
    }

    const handleMouseUp = () => {
      const drag = dragStateRef.current
      if (!drag.active) return
      drag.active = false
      didDragRef.current = drag.moved
      setIsDragging(false)
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
      if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current)
    }
  }, [])

  const scheduleResume = (delay = 2500) => {
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current)
    resumeTimerRef.current = window.setTimeout(() => {
      pausedRef.current = false
    }, delay)
  }

  const handleMouseDown = (e) => {
    if (e.button !== 0 || !scrollerRef.current) return
    didDragRef.current = false
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: scrollerRef.current.scrollLeft,
      moved: false,
    }
  }

  const handleClickCapture = (e) => {
    if (didDragRef.current) {
      e.preventDefault()
      e.stopPropagation()
      didDragRef.current = false
    }
  }

  const handleTouchStart = () => {
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current)
    pausedRef.current = true
  }

  return (
    <Section className="bg-bg gd-popular-dest-section">
      <Reveal>
        <SectionHeader
          title="Popular Destinations"
          subtitle="Discover Nepal’s most loved places — from lakeside cities to Himalayan trails."
          actionLabel="View All Destinations"
          actionTo="/destinations"
        />
      </Reveal>

      {destinations.length > 0 ? (
        <Reveal delay={80} className="relative">
          <div
            ref={scrollerRef}
            onMouseDown={handleMouseDown}
            onClickCapture={handleClickCapture}
            onMouseEnter={() => {
              if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current)
              pausedRef.current = true
            }}
            onMouseLeave={() => {
              pausedRef.current = false
            }}
            onFocusCapture={() => {
              if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current)
              pausedRef.current = true
            }}
            onBlurCapture={() => {
              pausedRef.current = false
            }}
            onTouchStart={handleTouchStart}
            onTouchEnd={() => scheduleResume()}
            onTouchCancel={() => scheduleResume()}
            className={`gd-popular-dest-track flex gap-gd-4 overflow-x-auto pb-gd-2${
              isDragging ? ' is-dragging' : ''
            }`}
            aria-label={t('Popular Destinations', 'Popular Destinations')}
          >
            {destinations.map((place) => (
              <Link
                key={place.id}
                to={`/destinations/${place.id}`}
                draggable={false}
                className="gd-destination-card relative h-[260px] w-[210px] shrink-0 overflow-hidden rounded-gd-xl sm:h-[280px] sm:w-[220px]"
                style={{
                  backgroundImage: `url(${resolveMediaUrl(place.image)})`,
                }}
              >
                <div className="absolute inset-x-0 bottom-0 z-10 p-gd-4 text-white">
                  <h3 className="gd-h4 text-white">{t(place.name, place.name)}</h3>
                  <p className="gd-caption mt-gd-2 flex items-center gap-1 text-white/90">
                    <MapPin className="h-3.5 w-3.5" />
                    {t(place.tagline, place.tagline)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </Reveal>
      ) : null}
    </Section>
  )
}
