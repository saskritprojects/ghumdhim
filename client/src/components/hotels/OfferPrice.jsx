import { useLanguage } from '../../context/LanguageContext'

const formatMoney = (n) => `NPR ${Number(n || 0).toLocaleString()}`

function hasLiveOffer({ originalPrice, effectivePrice, hasActiveOffer }) {
  const original = Number(originalPrice)
  const effective = Number(effectivePrice)
  return (
    Boolean(hasActiveOffer) &&
    Number.isFinite(original) &&
    Number.isFinite(effective) &&
    original > effective
  )
}

/** Days remaining, or null when the date is missing/past. */
export function offerDaysLeft(offerTill) {
  if (!offerTill) return null
  const end = new Date(offerTill)
  if (Number.isNaN(end.getTime())) return null
  const ms = end.getTime() - Date.now()
  if (ms <= 0) return null
  return Math.max(1, Math.ceil(ms / 86400000))
}

export function offerEndsLabel(offerTill) {
  const days = offerDaysLeft(offerTill)
  if (days == null) return ''
  if (days === 1) return 'Ends today'
  return `Ends in ${days} days`
}

export function offerValidUntilLabel(offerTill) {
  if (!offerTill) return ''
  const end = new Date(offerTill)
  if (Number.isNaN(end.getTime())) return ''
  return `Offer valid until ${end.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })}`
}

export function OfferBadge({ className = '' }) {
  const { t } = useLanguage()
  return <span className={`gd-offer-badge ${className}`.trim()}>{t('Offer', 'Offer')}</span>
}

/** Corner ribbon for image tiles: "OFFER -15%". */
export function OfferRibbon({ discountPercentage = 0, className = '' }) {
  const { t, tNumber } = useLanguage()
  const pct = Math.round(Number(discountPercentage) || 0)
  return (
    <span className={`gd-offer-ribbon ${className}`.trim()}>
      <em>{t('Offer', 'Offer')}</em>
      {pct > 0 ? <strong>-{tNumber(pct)}%</strong> : null}
    </span>
  )
}

/** Solid flag used beside room titles: "15% OFF". */
export function OfferFlag({ discountPercentage = 0, className = '' }) {
  const { t, tNumber } = useLanguage()
  const pct = Math.round(Number(discountPercentage) || 0)
  if (pct <= 0) return null
  return <span className={`gd-offer-flag ${className}`.trim()}>{tNumber(pct)}% {t('OFF', 'OFF')}</span>
}

export function OfferSavings({ originalPrice, effectivePrice, className = '' }) {
  const { t, tMoney } = useLanguage()
  const savings = Number(originalPrice) - Number(effectivePrice)
  if (!Number.isFinite(savings) || savings <= 0) return null
  return (
    <p className={`gd-offer-save ${className}`.trim()}>
      {t('You save', 'You save')} {tMoney(savings)}
    </p>
  )
}

export function OfferExpiry({ offerTill, variant = 'ends', className = '' }) {
  const { t, toNepaliDigits, lang } = useLanguage()
  const days = offerDaysLeft(offerTill)
  let text = ''
  if (days != null) {
    if (days === 1) text = t('Ends today', 'Ends today')
    else text = lang === 'ne' ? `${toNepaliDigits(days)} दिनमा समाप्त हुँदैछ` : `Ends in ${days} days`
  }
  if (!text) return null
  return <p className={`gd-offer-expiry ${className}`.trim()}>{text}</p>
}

/**
 * Tourist-facing offer price: crossed-out original with the discounted rate.
 * `layout="stack"` shows the original above the live price for cards and rooms.
 */
export default function OfferPrice({
  originalPrice,
  effectivePrice,
  discountPercentage = 0,
  hasActiveOffer = false,
  prefix = '',
  suffix = '/night',
  className = '',
  showBadge = true,
  showPercent = true,
  layout = 'inline',
}) {
  const { t, tMoney, tNumber } = useLanguage()
  const original = Number(originalPrice)
  const effective = Number(effectivePrice)
  const hasOffer = hasLiveOffer({ originalPrice, effectivePrice, hasActiveOffer })
  const stacked = layout === 'stack'
  const rootClass = `gd-offer-price${stacked ? ' is-stack' : ''} ${className}`.trim()
  const formatM = (n) => (tMoney ? tMoney(n) : formatMoney(n))
  const cleanSuffix = suffix ? t(suffix, suffix) : ''

  if (!hasOffer) {
    return (
      <span className={rootClass}>
        {prefix}
        <strong className="gd-offer-price-now">
          {formatM(effective || original)}
        </strong>
        {cleanSuffix ? <span className="gd-offer-price-unit">{cleanSuffix}</span> : null}
      </span>
    )
  }

  return (
    <span className={rootClass}>
      <span className="gd-offer-price-was">{formatM(original)}</span>
      {showBadge ? <OfferBadge /> : null}
      <strong className="gd-offer-price-now">
        {prefix}
        {formatM(effective)}
      </strong>
      {cleanSuffix ? <span className="gd-offer-price-unit">{cleanSuffix}</span> : null}
      {showPercent && discountPercentage > 0 ? (
        <span className="gd-offer-pct">-{tNumber(Math.round(discountPercentage))}%</span>
      ) : null}
    </span>
  )
}
