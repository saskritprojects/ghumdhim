import { LayoutGrid, List } from 'lucide-react'
import HotelCard from './HotelCard'
import Pagination from '../ui/Pagination'
import Select from '../ui/Select'

const PAGE_SIZE = 8

export default function HotelGrid({
  items,
  total,
  page,
  pages,
  sort,
  view,
  filters,
  onSortChange,
  onViewChange,
  onPageChange,
  loading,
}) {
  return (
    <div id="hotels-results" className="scroll-mt-24">
      <div className="mb-gd-5 flex flex-col gap-gd-3">
        <div className="gd-hotels-results-toolbar">
          <p className="gd-hotels-results-count gd-body-sm font-semibold text-ink">
            Showing {total} hotel{total === 1 ? '' : 's'} in Nepal
          </p>

          {filters && <div className="gd-hotels-results-filters">{filters}</div>}

          <div className="gd-hotels-results-actions flex flex-wrap items-center gap-gd-3">
            <div className="gd-toolbar-sort">
              <span>Sort by</span>
              <Select
                value={sort}
                onChange={(e) => onSortChange(e.target.value)}
                className="gd-select-sm min-w-[160px]"
              >
                <option value="recommended">Recommended</option>
                <option value="rating">Top Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name">Name A–Z</option>
              </Select>
            </div>

            <div className="flex overflow-hidden rounded-gd-md border border-line">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => onViewChange('grid')}
                className={`p-2 ${view === 'grid' ? 'bg-brand text-white' : 'bg-white text-muted'}`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => onViewChange('list')}
                className={`p-2 ${view === 'list' ? 'bg-brand text-white' : 'bg-white text-muted'}`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-gd-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: PAGE_SIZE }).map((_, i) => (
            <div
              key={i}
              className="h-[380px] animate-pulse rounded-gd-xl bg-white"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-gd-xl border border-line bg-white p-gd-10 text-center">
          <p className="gd-h4 text-ink">No hotels found</p>
          <p className="gd-body-sm mt-gd-2 text-muted">
            Try adjusting your search or filters.
          </p>
        </div>
      ) : (
        <div
          className={
            view === 'list'
              ? 'grid grid-cols-1 gap-gd-4'
              : 'grid grid-cols-1 gap-gd-4 sm:grid-cols-2 lg:grid-cols-4'
          }
        >
          {items.map((hotel) => (
            <HotelCard key={hotel.id} hotel={hotel} />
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
            .getElementById('hotels-results')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }}
      />
    </div>
  )
}
