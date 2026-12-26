import { useEffect, useId, useRef, useState } from 'react'
import {
  MapPin,
  LayoutGrid,
  Signal,
  Wallet,
  Clock,
  ArrowUpDown,
  ChevronDown,
  X,
  SlidersHorizontal,
} from 'lucide-react'

const DEFAULT_CATEGORIES = [
  'Adventure',
  'Outdoor',
  'Culture',
  'Wellness',
  'Water Activities',
  'Wildlife',
  'Food & Drink',
  'Photography',
  'Family Friendly',
]

const DURATION_OPTIONS = [
  { id: 'short', label: 'Up to 3 hours' },
  { id: 'half', label: 'Half day (3–6 hrs)' },
  { id: 'full', label: 'Full day (6+ hrs)' },
  { id: 'multi', label: 'Multi-day' },
]

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Top rated' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A–Z' },
]

const PRICE_PRESETS = [
  { label: 'Any price', min: '', max: '' },
  { label: 'Under NPR 3k', min: '', max: 3000 },
  { label: 'NPR 3k – 8k', min: 3000, max: 8000 },
  { label: 'NPR 8k – 15k', min: 8000, max: 15000 },
  { label: 'Premium 15k+', min: 15000, max: '' },
]

function FilterMenu({ id, label, icon: Icon, open, active, badge, onToggle, children }) {
  return (
    <div className={`relative ${open ? 'z-30' : 'z-0'}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className={`gd-hotel-filter-btn ${active ? 'is-active' : ''}`.trim()}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
        {badge > 0 && <span className="gd-hotel-filter-badge">{badge}</span>}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-60 transition ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div id={id} className="gd-hotel-filter-panel" role="dialog">
          {children}
        </div>
      )}
    </div>
  )
}

function OptionRow({ selected, onClick, children }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onClick}
      className={`gd-hotel-filter-option ${selected ? 'is-selected' : ''}`.trim()}
    >
      {children}
    </button>
  )
}

function CheckRow({ checked, onChange, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-gd-md px-2 py-2 text-[13px] text-ink transition hover:bg-surface">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded accent-brand"
      />
      <span className="flex-1">{children}</span>
    </label>
  )
}

export default function ActivityFilters({
  destinations = [],
  categories = [],
  difficulties = [],
  destination,
  difficulty,
  minPrice,
  maxPrice,
  selectedDurations,
  sort,
  selectedCategory,
  onCategoryChange,
  onDestinationChange,
  onDifficultyChange,
  onPriceChange,
  onToggleDuration,
  onSortChange,
  onClear,
  inline = false,
}) {
  const rootRef = useRef(null)
  const [openMenu, setOpenMenu] = useState(null)
  const baseId = useId()

  const priceActive =
    (maxPrice !== '' && maxPrice != null) || (minPrice !== '' && minPrice != null)

  const categoryList =
    categories.length > 0
      ? categories.map((c) => (typeof c === 'string' ? c : c.name || c.label)).filter(Boolean)
      : DEFAULT_CATEGORIES

  const difficultyOptions = [
    { value: '', label: 'All levels' },
    ...difficulties.map((level) => ({ value: level, label: level })),
  ]

  const activeTags = [
    ...(selectedCategory
      ? [
          {
            key: 'category',
            label: selectedCategory,
            clear: () => onCategoryChange?.(''),
          },
        ]
      : []),
    ...(destination
      ? [{ key: 'dest', label: destination, clear: () => onDestinationChange('') }]
      : []),
    ...(difficulty
      ? [{ key: 'diff', label: difficulty, clear: () => onDifficultyChange('') }]
      : []),
    ...(priceActive
      ? [
          {
            key: 'price',
            label: maxPrice
              ? `Up to NPR ${Number(maxPrice).toLocaleString()}`
              : `From NPR ${Number(minPrice).toLocaleString()}`,
            clear: () => onPriceChange('', ''),
          },
        ]
      : []),
    ...selectedDurations.map((id) => {
      const opt = DURATION_OPTIONS.find((o) => o.id === id)
      return {
        key: `dur-${id}`,
        label: opt?.label || id,
        clear: () => onToggleDuration(id),
      }
    }),
    ...(sort && sort !== 'recommended'
      ? [
          {
            key: 'sort',
            label: SORT_OPTIONS.find((o) => o.value === sort)?.label || sort,
            clear: () => onSortChange('recommended'),
          },
        ]
      : []),
  ]

  useEffect(() => {
    if (!openMenu) return undefined
    const onPointerDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpenMenu(null)
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [openMenu])

  const toggleMenu = (name) => setOpenMenu((prev) => (prev === name ? null : name))

  return (
    <div
      ref={rootRef}
      className={
        inline ? 'gd-hotel-filters-inline gd-guides-filters-inline' : 'border-b border-line bg-panel'
      }
    >
      <div className={`flex flex-col gap-gd-3 ${inline ? '' : 'py-gd-3 sm:py-gd-4'}`}>
        <div
          className={`flex flex-wrap items-center gap-2 ${
            inline ? 'justify-end' : ''
          }`}
        >
          {!inline && (
            <span className="mr-1 hidden items-center gap-1.5 text-[13px] font-semibold text-muted sm:inline-flex">
              <SlidersHorizontal className="h-4 w-4" />
              Refine
            </span>
          )}

          <FilterMenu
            id={`${baseId}-cat`}
            label={selectedCategory || 'Categories'}
            icon={LayoutGrid}
            open={openMenu === 'cat'}
            active={Boolean(selectedCategory)}
            badge={selectedCategory ? 1 : 0}
            onToggle={() => toggleMenu('cat')}
          >
            <p className="gd-hotel-filter-panel-title">Categories</p>
            <div className="gd-hotel-filter-option-list" role="listbox">
              <OptionRow
                selected={!selectedCategory}
                onClick={() => {
                  onCategoryChange?.('')
                  setOpenMenu(null)
                }}
              >
                All categories
              </OptionRow>
              {categoryList.map((name) => (
                <OptionRow
                  key={name}
                  selected={selectedCategory === name}
                  onClick={() => {
                    onCategoryChange?.(name)
                    setOpenMenu(null)
                  }}
                >
                  {name}
                </OptionRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-dest`}
            label={destination || 'Destination'}
            icon={MapPin}
            open={openMenu === 'dest'}
            active={Boolean(destination)}
            badge={destination ? 1 : 0}
            onToggle={() => toggleMenu('dest')}
          >
            <p className="gd-hotel-filter-panel-title">Destination</p>
            <div className="gd-hotel-filter-option-list" role="listbox">
              <OptionRow
                selected={!destination}
                onClick={() => {
                  onDestinationChange('')
                  setOpenMenu(null)
                }}
              >
                All destinations
              </OptionRow>
              {destinations.map((d) => (
                <OptionRow
                  key={d.name}
                  selected={destination === d.name}
                  onClick={() => {
                    onDestinationChange(d.name)
                    setOpenMenu(null)
                  }}
                >
                  {d.name}
                  {d.count != null && (
                    <span className="ml-auto text-[11px] font-semibold text-muted">
                      {d.count}
                    </span>
                  )}
                </OptionRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-diff`}
            label={difficulty || 'Difficulty'}
            icon={Signal}
            open={openMenu === 'diff'}
            active={Boolean(difficulty)}
            badge={difficulty ? 1 : 0}
            onToggle={() => toggleMenu('diff')}
          >
            <p className="gd-hotel-filter-panel-title">Difficulty level</p>
            <div className="gd-hotel-filter-option-list" role="listbox">
              {difficultyOptions.map((opt) => (
                <OptionRow
                  key={opt.value || 'any-diff'}
                  selected={difficulty === opt.value}
                  onClick={() => {
                    onDifficultyChange(opt.value)
                    setOpenMenu(null)
                  }}
                >
                  {opt.label}
                </OptionRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-price`}
            label={
              priceActive
                ? maxPrice
                  ? `≤ NPR ${Number(maxPrice).toLocaleString()}`
                  : `≥ NPR ${Number(minPrice).toLocaleString()}`
                : 'Price'
            }
            icon={Wallet}
            open={openMenu === 'price'}
            active={priceActive}
            badge={priceActive ? 1 : 0}
            onToggle={() => toggleMenu('price')}
          >
            <p className="gd-hotel-filter-panel-title">Price per person (NPR)</p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {PRICE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onPriceChange(preset.min, preset.max)}
                  className={`gd-hotel-filter-preset ${
                    minPrice === preset.min && maxPrice === preset.max
                      ? 'is-active'
                      : ''
                  }`.trim()}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {priceActive ? (
              <p className="gd-caption mt-2 text-center font-medium text-ink">
                {minPrice !== '' && minPrice != null
                  ? `From NPR ${Number(minPrice).toLocaleString()}`
                  : 'Any minimum'}
                {' · '}
                {maxPrice !== '' && maxPrice != null
                  ? `Up to NPR ${Number(maxPrice).toLocaleString()}`
                  : 'Any maximum'}
              </p>
            ) : (
              <p className="gd-caption mt-2 text-center font-medium text-ink">
                Any price
              </p>
            )}
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-duration`}
            label="Duration"
            icon={Clock}
            open={openMenu === 'duration'}
            active={selectedDurations.length > 0}
            badge={selectedDurations.length}
            onToggle={() => toggleMenu('duration')}
          >
            <p className="gd-hotel-filter-panel-title">Duration</p>
            <div className="space-y-0.5">
              {DURATION_OPTIONS.map((opt) => (
                <CheckRow
                  key={opt.id}
                  checked={selectedDurations.includes(opt.id)}
                  onChange={() => onToggleDuration(opt.id)}
                >
                  {opt.label}
                </CheckRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-sort`}
            label={SORT_OPTIONS.find((o) => o.value === sort)?.label || 'Sort'}
            icon={ArrowUpDown}
            open={openMenu === 'sort'}
            active={sort !== 'recommended'}
            badge={sort !== 'recommended' ? 1 : 0}
            onToggle={() => toggleMenu('sort')}
          >
            <p className="gd-hotel-filter-panel-title">Sort activities</p>
            <div className="gd-hotel-filter-option-list" role="listbox">
              {SORT_OPTIONS.map((opt) => (
                <OptionRow
                  key={opt.value}
                  selected={sort === opt.value}
                  onClick={() => {
                    onSortChange(opt.value)
                    setOpenMenu(null)
                  }}
                >
                  {opt.label}
                </OptionRow>
              ))}
            </div>
          </FilterMenu>

          {activeTags.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className={`text-[13px] font-semibold text-brand transition hover:text-brand-dark ${
                inline ? '' : 'ml-auto'
              }`}
            >
              Clear filters
            </button>
          )}
        </div>

        {activeTags.length > 0 && (
          <div
            className={`flex flex-wrap items-center gap-2 ${
              inline ? 'justify-end' : ''
            }`}
          >
            {activeTags.map((tag) => (
              <button
                key={tag.key}
                type="button"
                onClick={tag.clear}
                className="gd-hotel-active-tag"
              >
                {tag.label}
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
