import { useEffect, useRef, useState } from 'react'

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Scroll-triggered fade/slide-up reveal.
 * Adds `is-in` once when ~18% of the element is visible.
 */
export default function Reveal({
  as: Tag = 'div',
  className = '',
  delay = 0,
  stagger = false,
  style,
  children,
  ...rest
}) {
  const ref = useRef(null)
  const [inView, setInView] = useState(() => prefersReducedMotion())

  useEffect(() => {
    const el = ref.current
    if (!el || inView) return undefined

    if (prefersReducedMotion()) {
      setInView(true)
      return undefined
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          observer.disconnect()
        }
      },
      { threshold: 0.18, rootMargin: '0px 0px -40px 0px' }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [inView])

  const classes = [
    'gd-reveal',
    stagger ? 'gd-reveal-stagger' : '',
    inView ? 'is-in' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const mergedStyle =
    delay > 0 ? { ...style, transitionDelay: `${delay}ms` } : style

  return (
    <Tag ref={ref} className={classes} style={mergedStyle} {...rest}>
      {children}
    </Tag>
  )
}
