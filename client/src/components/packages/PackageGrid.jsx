import PackageCard from './PackageCard'
import Pagination from '../ui/Pagination'

const PAGE_SIZE = 8

export default function PackageGrid({
  items,
  total,
  page,
  pages,
  sort,
  filters,
  maxPrice,
  onSortChange,
  onPriceChange,
  onPageChange,
  loading,
}) {
  return (
    <div id="packages-results" className="scroll-mt-24">
      <div className="gd-pkg-filters-panel">
        <div className="gd-pkg-toolbar">
          <p className="gd-pkg-count">
            {loading
              ? 'Loading…'
              : `${total} package${total === 1 ? '' : 's'}`}
            {!loading ? <span> matched your search</span> : null}
          </p>

          <div className="gd-pkg-controls">
            <label className="gd-pkg-budget">
              {maxPrice
                ? `Budget ≤ NPR ${Number(maxPrice).toLocaleString()}`
                : 'Any budget'}
              <input
                type="number"
                min={0}
                placeholder="Max NPR"
                value={maxPrice}
                onChange={(e) => onPriceChange('', e.target.value)}
                aria-label="Maximum budget per person"
              />
            </label>

            <label className="gd-pkg-sort">
              <span>Sort</span>
              <select
                value={sort}
                onChange={(e) => onSortChange(e.target.value)}
                className="gd-pkg-sort-select"
              >
                <option value="recommended">Recommended</option>
                <option value="rating">Top rated</option>
                <option value="price_asc">Price ↑</option>
                <option value="price_desc">Price ↓</option>
                <option value="duration">Duration</option>
                <option value="name">Name A–Z</option>
              </select>
            </label>
          </div>
        </div>

        <div className="gd-pkg-filter-row">{filters}</div>
      </div>

      {loading ? (
        <div className="gd-pkg-list">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-[240px] animate-pulse rounded-[16px] border border-[var(--pkg-line)] bg-panel"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="gd-pkg-empty">
          <p className="gd-pkg-count">No packages found</p>
          <p style={{ marginTop: 8, color: 'var(--pkg-muted)', fontSize: 14 }}>
            Try a different destination, trip type, or budget.
          </p>
        </div>
      ) : (
        <div className="gd-pkg-list">
          {items.map((pkg) => (
            <PackageCard key={pkg.id || pkg._id || pkg.slug} pkg={pkg} />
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
            .getElementById('packages-results')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }}
      />
    </div>
  )
}
