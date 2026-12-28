import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  MapPin,
  Star,
  Heart,
  Share2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import Container from '../ui/Container'
import { resolveMediaUrl } from '../../utils/mediaUrl'

/**
 * Full-bleed gallery hero — brand + place name only.
 * Meta facts live in the page body (no duplication).
 */
export default function DestinationDetailHero({
  place,
  gallery = [],
  activeImage,
  galleryIndex = 0,
  onSelectImage,
  onPrev,
  onNext,
  onWishlist,
  showWishlist = true,
  wishlisted = false,
  onShare,
  rating = 0,
  reviewCount = 0,
}) {
  const images = (gallery.length ? gallery : [place.image])
    .map((src) => resolveMediaUrl(src))
    .filter(Boolean)
  const current = resolveMediaUrl(activeImage) || images[0]
  const canCycle = images.length > 1

  return (
    <section className="gd-dest-hero relative isolate overflow-hidden bg-[#0f1a28]">
      <div className="relative h-[min(72vh,620px)] min-h-[420px] w-full">
        <img
          key={current}
          src={current}
          alt={place.name}
          className="gd-dest-hero-img absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(15,26,40,0.45)_0%,rgba(15,26,40,0.2)_40%,rgba(15,26,40,0.88)_100%)]" />

        <Container wide className="relative z-10 flex h-full flex-col justify-between py-6 sm:py-8">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/destinations"
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-white/90 transition hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Destinations
            </Link>
            <div className="flex items-center gap-2">
              {showWishlist ? (
                <button
                  type="button"
                  onClick={onWishlist}
                  aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  aria-pressed={wishlisted}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-white backdrop-blur transition hover:bg-white/20"
                >
                  <Heart
                    className={`h-5 w-5 ${
                      wishlisted ? 'fill-red-500 text-red-500' : ''
                    }`}
                    strokeWidth={1.75}
                  />
                </button>
              ) : null}
              <button
                type="button"
                onClick={onShare}
                aria-label="Share"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-white backdrop-blur transition hover:bg-white/20 sm:w-auto sm:gap-2 sm:px-3.5"
              >
                <Share2 className="h-4 w-4" />
                <span className="hidden sm:inline text-[13px] font-semibold">
                  Share
                </span>
              </button>
            </div>
          </div>

          <div className="max-w-3xl pb-2 max-sm:px-11">
            <p className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-white/75">
              <MapPin className="h-3.5 w-3.5 text-brand" />
              {place.locationLabel || `${place.region}, ${place.province}`}
            </p>
            <h1 className="gd-h1 text-balance text-white drop-shadow-sm">
              {place.name}
            </h1>
            {(place.tagline || place.description) && (
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/80 sm:text-[16px]">
                {place.tagline || place.description}
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white">
                <Star className="h-4 w-4 fill-[#f5a623] text-[#f5a623]" />
                {reviewCount > 0
                  ? `${Number(rating).toFixed(1)} · ${reviewCount} review${reviewCount === 1 ? '' : 's'}`
                  : 'No reviews yet'}
              </span>
              {canCycle ? (
                <span className="text-[12px] font-medium text-white/60">
                  Photo {galleryIndex + 1} of {images.length}
                </span>
              ) : null}
            </div>
          </div>
        </Container>

        {canCycle ? (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={(e) => {
                e.preventDefault()
                onPrev?.()
              }}
              className="absolute left-3 top-[30%] z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-ink shadow transition hover:bg-panel sm:left-6 sm:top-1/2"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={(e) => {
                e.preventDefault()
                onNext?.()
              }}
              className="absolute right-3 top-[30%] z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-ink shadow transition hover:bg-panel sm:right-6 sm:top-1/2"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        ) : null}
      </div>

      {images.length > 1 ? (
        <div className="border-t border-white/10 bg-[#0f1a28]">
          <Container wide className="py-3">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  type="button"
                  onClick={() => onSelectImage(src)}
                  className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-md ring-2 transition sm:h-16 sm:w-24 ${
                    current === src
                      ? 'ring-brand'
                      : 'ring-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </Container>
        </div>
      ) : null}
    </section>
  )
}

export function MediaTile({ item, to }) {
  const src = resolveMediaUrl(item?.image)
  const inner = (
    <article className="group relative aspect-[4/3] overflow-hidden rounded-xl bg-surface">
      {src ? (
        <img
          src={src}
          alt={item.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
        />
      ) : null}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,rgba(15,26,40,0.82)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 p-3">
        <p className="text-[14px] font-semibold text-white">{item.name}</p>
        {item.meta ? (
          <p className="mt-0.5 text-[12px] text-white/75">{item.meta}</p>
        ) : null}
      </div>
    </article>
  )
  return to ? <Link to={to}>{inner}</Link> : inner
}
