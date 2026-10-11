import { useState } from 'react'
import { heroFallback } from '../../assets/heroes'

/**
 * Full-bleed hero background with Unsplash fallback on load error.
 */
export default function HeroImage({
  src,
  alt,
  className = 'absolute inset-0 h-full w-full object-cover object-center',
}) {
  const [imgSrc, setImgSrc] = useState(src)

  return (
    <img
      src={imgSrc}
      alt={alt}
      className={className}
      loading="eager"
      fetchPriority="high"
      onError={() => {
        if (imgSrc !== heroFallback) setImgSrc(heroFallback)
      }}
    />
  )
}
