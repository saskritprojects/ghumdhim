import { useEffect, useState } from 'react'
import { heroFallback, heroHomeSlides } from '../../assets/heroes'

const INTERVAL_MS = 3000
const FADE_MS = 900

export default function HeroCarousel({
  className = 'absolute inset-0 h-full w-full object-cover object-[center_35%]',
}) {
  const [active, setActive] = useState(0)
  const [failed, setFailed] = useState(() => new Set())

  useEffect(() => {
    heroHomeSlides.forEach((slide) => {
      const img = new Image()
      img.src = slide.src
    })
  }, [])

  useEffect(() => {
    if (heroHomeSlides.length <= 1) return undefined

    const id = window.setInterval(() => {
      setActive((prev) => (prev + 1) % heroHomeSlides.length)
    }, INTERVAL_MS)

    return () => window.clearInterval(id)
  }, [])

  const resolveSrc = (index) => {
    const slide = heroHomeSlides[index]
    if (failed.has(slide.src)) return heroFallback
    return slide.src
  }

  return (
    <>
      {heroHomeSlides.map((slide, index) => {
        const isActive = index === active
        return (
          <img
            key={slide.src}
            src={resolveSrc(index)}
            alt={slide.alt}
            aria-hidden={!isActive}
            className={`${className} transition-opacity ease-in-out ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
            style={{ transitionDuration: `${FADE_MS}ms` }}
            loading={index === 0 ? 'eager' : 'lazy'}
            fetchPriority={index === 0 ? 'high' : 'auto'}
            onError={() => {
              setFailed((prev) => new Set(prev).add(slide.src))
            }}
          />
        )
      })}

      <div
        className="absolute bottom-24 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 sm:bottom-28 lg:bottom-32"
        aria-label="Hero image carousel"
        role="tablist"
      >
        {heroHomeSlides.map((slide, index) => (
          <button
            key={slide.src}
            type="button"
            role="tab"
            aria-selected={index === active}
            aria-label={`Show slide ${index + 1}: ${slide.alt}`}
            onClick={() => setActive(index)}
            className={`h-2 rounded-full transition-all ${
              index === active
                ? 'w-6 bg-white'
                : 'w-2 bg-white/50 hover:bg-white/75'
            }`}
          />
        ))}
      </div>
    </>
  )
}
