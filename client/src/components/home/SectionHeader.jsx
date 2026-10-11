import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'

export default function SectionHeader({
  title,
  subtitle,
  actionLabel,
  actionTo,
}) {
  const { t } = useLanguage()

  return (
    <div className="mb-gd-8 flex flex-col gap-gd-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-xl">
        <h2 className="gd-h2 text-ink">{t(title, title)}</h2>
        {subtitle && (
          <p className="gd-body-sm mt-gd-2 text-muted">{t(subtitle, subtitle)}</p>
        )}
      </div>
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="gd-body-sm inline-flex shrink-0 items-center gap-1 font-semibold text-brand transition hover:text-brand-dark"
        >
          {t(actionLabel, actionLabel)}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  )
}
