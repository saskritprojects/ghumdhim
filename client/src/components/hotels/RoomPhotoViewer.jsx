import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

/**
 * Full-screen room photo viewer: arrows, thumbnails, Esc and arrow keys.
 */
export default function RoomPhotoViewer({
  open,
  images = [],
  title = '',
  startIndex = 0,
  onClose,
}) {
  const [index, setIndex] = useState(0)
  const count = images.length

  useEffect(() => {
    if (!open) return
    setIndex(Math.min(Math.max(0, startIndex), Math.max(0, count - 1)))
  }, [open, startIndex, count])

  const step = useCallback(
    (dir) => setIndex((i) => (count ? (i + dir + count) % count : 0)),
    [count]
  )

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose, step])

  if (!open || !count) return null

  return (
    <div
      className="gd-photoview"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} photos`}
      onClick={onClose}
    >
      <button
        type="button"
        className="gd-photoview-close"
        onClick={onClose}
        aria-label="Close photos"
      >
        <X className="h-5 w-5" />
      </button>

      <figure className="gd-photoview-stage" onClick={(e) => e.stopPropagation()}>
        <img src={images[index]} alt={`${title} photo ${index + 1}`} />
        <figcaption>
          <strong>{title}</strong>
          {count > 1 ? (
            <span>
              {index + 1} / {count}
            </span>
          ) : null}
        </figcaption>
      </figure>

      {count > 1 ? (
        <>
          <button
            type="button"
            className="gd-photoview-nav is-prev"
            aria-label="Previous photo"
            onClick={(e) => {
              e.stopPropagation()
              step(-1)
            }}
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            className="gd-photoview-nav is-next"
            aria-label="Next photo"
            onClick={(e) => {
              e.stopPropagation()
              step(1)
            }}
          >
            <ChevronRight className="h-6 w-6" />
          </button>

          <div
            className="gd-photoview-strip"
            onClick={(e) => e.stopPropagation()}
          >
            {images.map((src, i) => (
              <button
                type="button"
                key={`${src}-${i}`}
                className={i === index ? 'is-on' : ''}
                aria-label={`Photo ${i + 1}`}
                onClick={() => setIndex(i)}
              >
                <img src={src} alt="" />
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}
