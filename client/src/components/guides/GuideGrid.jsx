import GuideCard from './GuideCard'
import Pagination from '../ui/Pagination'

const PAGE_SIZE = 9

const SPEC_LABELS = {
  Trekking: 'Trekking guides',
  Cultural: 'Cultural guides',
  Adventure: 'Adventure guides',
  Wildlife: 'Wildlife guides',
  City: 'City guides',
  Photography: 'Photography guides',
}

export default function GuideGrid({
  items,
  total = 0,
  page,
  pages,
  specialization = '',
  filters,
  onPageChange,
  loading,
}) {
  const heading = specialization
    ? SPEC_LABELS[specialization] || `${specialization} guides`
    : 'All guides'

  return (
    <div id="guides-results" className="scroll-mt-36">
      <div className="mb-gd-5 flex flex-col gap-gd-3">
        <div className="gd-guides-results-toolbar">
          <div className="gd-guides-results-heading">
            <h2 className="gd-h3 text-ink">{heading}</h2>
            {!loading && (
              <p className="gd-body-sm mt-1 text-muted">
                {total} guide{total === 1 ? '' : 's'} available
                {specialization ? ` · ${specialization}` : ''}
              </p>
            )}
          </div>

          {filters && <div className="gd-guides-results-filters">{filters}</div>}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-gd-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <div
              key={i}
              className="h-[360px] animate-pulse rounded-gd-xl bg-panel"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-gd-xl border border-line bg-panel p-gd-10 text-center">
          <p className="gd-h4 text-ink">No guides found</p>
          <p className="gd-body-sm mt-gd-2 text-muted">
            Try another specialization or adjust your filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-gd-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {items.map((guide) => (
            <GuideCard key={guide.id} guide={guide} />
          ))}
        </div>
      )}

      <Pagination
        page={page}
        pages={pages}
        total={total}
        pageSize={PAGE_SIZE}
        onPageChange={(next) => {
          onPageChange(next)
          document
            .getElementById('guides-results')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }}
      />
    </div>
  )
}
