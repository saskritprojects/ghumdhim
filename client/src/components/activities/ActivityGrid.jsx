import ActivityCard from './ActivityCard'
import Pagination from '../ui/Pagination'

const PAGE_SIZE = 9

export default function ActivityGrid({
  items,
  total,
  page,
  pages,
  category = '',
  filters,
  onPageChange,
  loading,
}) {
  const heading = category ? `${category} activities` : 'All activities'

  return (
    <div id="activities-results" className="scroll-mt-36">
      <div className="mb-gd-5 flex flex-col gap-gd-3">
        <div className="gd-guides-results-toolbar">
          <div className="gd-guides-results-heading">
            <h2 className="gd-h3 text-ink">{heading}</h2>
            {!loading && (
              <p className="gd-body-sm mt-1 text-muted">
                {total} activit{total === 1 ? 'y' : 'ies'} found
                {category ? ` · ${category}` : ''}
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
              className="h-[300px] animate-pulse rounded-gd-xl bg-panel"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-gd-xl border border-line bg-panel p-gd-10 text-center">
          <p className="gd-h4 text-ink">No activities found</p>
          <p className="gd-body-sm mt-gd-2 text-muted">
            Try adjusting your search or filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-gd-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {items.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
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
            .getElementById('activities-results')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }}
      />
    </div>
  )
}
