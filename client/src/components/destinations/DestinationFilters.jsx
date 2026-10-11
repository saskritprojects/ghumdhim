import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import Button from '../ui/Button'
import Select from '../ui/Select'

const MONTH_OPTIONS = [
  { value: '', label: 'Any month' },
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
]

function FilterGroup({ title, open, onToggle, children }) {
  return (
    <div className="border-b border-line py-gd-4">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between text-left"
      >
        <span className="gd-body-sm font-bold text-ink">{title}</span>
        <ChevronDown
          className={`h-4 w-4 text-muted transition ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <div className="mt-gd-3 space-y-gd-2">{children}</div>}
    </div>
  )
}

export default function DestinationFilters({
  popularForOptions,
  selectedPopularFor,
  selectedInterests = [],
  maxBudget = '',
  month = '',
  monthOptions,
  onTogglePopularFor,
  onToggleInterest,
  onMaxBudgetChange,
  onMonthChange,
  onClear,
  onApply,
}) {
  const [openPopular, setOpenPopular] = useState(true)
  const [openInterest, setOpenInterest] = useState(true)
  const [openBudget, setOpenBudget] = useState(true)
  const [openBestTime, setOpenBestTime] = useState(true)

  const months =
    monthOptions?.length > 0
      ? [
          { value: '', label: 'Any month' },
          ...monthOptions.map((m) => ({
            value: String(m.value),
            label: m.label,
          })),
        ]
      : MONTH_OPTIONS

  return (
    <aside className="rounded-gd-xl border border-line bg-white p-gd-5">
      <div className="gd-filter-panel-header">
        <h2 className="gd-filter-panel-title">Filter Destinations</h2>
        <button
          type="button"
          onClick={onClear}
          className="gd-caption shrink-0 font-semibold text-brand transition hover:text-brand-dark"
        >
          Clear All
        </button>
      </div>

      <FilterGroup
        title="Popular For"
        open={openPopular}
        onToggle={() => setOpenPopular((v) => !v)}
      >
        {popularForOptions.map((tag) => (
          <label
            key={tag}
            className="flex cursor-pointer items-center gap-2 gd-body-sm text-ink"
          >
            <input
              type="checkbox"
              checked={selectedPopularFor.includes(tag)}
              onChange={() => onTogglePopularFor(tag)}
              className="h-3.5 w-3.5 accent-brand"
            />
            {tag}
          </label>
        ))}
      </FilterGroup>

      <FilterGroup
        title="Interest tags"
        open={openInterest}
        onToggle={() => setOpenInterest((v) => !v)}
      >
        {popularForOptions.map((tag) => (
          <label
            key={`interest-${tag}`}
            className="flex cursor-pointer items-center gap-2 gd-body-sm text-ink"
          >
            <input
              type="checkbox"
              checked={selectedInterests.includes(tag)}
              onChange={() => onToggleInterest(tag)}
              className="h-3.5 w-3.5 accent-brand"
            />
            {tag}
          </label>
        ))}
      </FilterGroup>

      <FilterGroup
        title="Max daily budget (NPR)"
        open={openBudget}
        onToggle={() => setOpenBudget((v) => !v)}
      >
        <input
          type="number"
          min="0"
          step="500"
          value={maxBudget}
          onChange={(e) => onMaxBudgetChange(e.target.value)}
          placeholder="e.g. 8000"
          className="h-10 w-full rounded-gd-lg border border-line px-3 gd-body-sm outline-none focus:border-brand"
        />
        <p className="gd-caption text-muted">
          Destinations with estimated daily budget at or below this amount
        </p>
      </FilterGroup>

      <FilterGroup
        title="Best month to visit"
        open={openBestTime}
        onToggle={() => setOpenBestTime((v) => !v)}
      >
        <Select
          value={month}
          onChange={(e) => onMonthChange(e.target.value)}
          options={months}
          aria-label="Best month"
        />
      </FilterGroup>

      <div className="mt-gd-5">
        <Button
          type="button"
          className="h-11 w-full px-4 text-sm"
          onClick={onApply}
        >
          Apply Filters
        </Button>
      </div>
    </aside>
  )
}
