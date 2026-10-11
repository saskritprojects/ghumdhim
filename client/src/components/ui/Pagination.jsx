import { ChevronLeft, ChevronRight } from 'lucide-react'

function buildPageItems(page, pages, siblingCount = 1) {
  if (pages <= 7) {
    return Array.from({ length: pages }, (_, i) => i + 1)
  }

  const items = []
  const left = Math.max(2, page - siblingCount)
  const right = Math.min(pages - 1, page + siblingCount)

  items.push(1)
  if (left > 2) items.push('ellipsis-left')
  for (let i = left; i <= right; i += 1) items.push(i)
  if (right < pages - 1) items.push('ellipsis-right')
  items.push(pages)

  return items
}

export default function Pagination({
  page,
  pages,
  onPageChange,
  total,
  pageSize,
  className = '',
}) {
  if (!pages || pages <= 1) return null

  const items = buildPageItems(page, pages)
  const from = total ? (page - 1) * pageSize + 1 : null
  const to = total ? Math.min(page * pageSize, total) : null

  return (
    <nav
      className={`gd-pagination ${className}`.trim()}
      aria-label="Pagination"
    >
      {(from || to) && total != null && (
        <p className="gd-pagination-meta">
          Showing <strong>{from}</strong>–<strong>{to}</strong> of{' '}
          <strong>{total}</strong>
        </p>
      )}

      <div className="gd-pagination-controls">
        <button
          type="button"
          className="gd-pagination-btn gd-pagination-nav"
          disabled={page <= 1}
          aria-label="Previous page"
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        <div className="gd-pagination-pages">
          {items.map((item) =>
            typeof item === 'string' ? (
              <span key={item} className="gd-pagination-ellipsis" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-label={`Page ${item}`}
                aria-current={item === page ? 'page' : undefined}
                className={`gd-pagination-btn gd-pagination-page ${
                  item === page ? 'is-active' : ''
                }`}
                onClick={() => onPageChange(item)}
              >
                {item}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          className="gd-pagination-btn gd-pagination-nav"
          disabled={page >= pages}
          aria-label="Next page"
          onClick={() => onPageChange(page + 1)}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  )
}
