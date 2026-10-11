import { useEffect, useId, useRef, useState } from 'react'
import {
  Languages,
  Compass,
  Briefcase,
  Wallet,
  Star,
  ArrowUpDown,
  ChevronDown,
  X,
  SlidersHorizontal,
} from 'lucide-react'

const RATING_OPTIONS = [
  { value: '', label: 'Any rating' },
  { value: '4.5', label: '4.5+ stars' },
  { value: '4', label: '4.0+ stars' },
  { value: '3.5', label: '3.5+ stars' },
]

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Top rated' },
  { value: 'experience', label: 'Most experienced' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A–Z' },
]

const EXPERIENCE_PRESETS = [
  { label: 'Any', value: '' },
  { label: '3+ years', value: '3' },
  { label: '5+ years', value: '5' },
  { label: '10+ years', value: '10' },
]

const PRICE_PRESETS = [
  { label: 'Any rate', value: '' },
  { label: 'Under NPR 5k', value: '5000' },
  { label: 'Under NPR 8k', value: '8000' },
  { label: 'Under NPR 12k', value: '12000' },
]

const DEFAULT_SPECS = [
  { value: '', label: 'Any specialization' },
  { value: 'Trekking', label: 'Trekking' },
  { value: 'Cultural', label: 'Cultural' },
  { value: 'Adventure', label: 'Adventure' },
  { value: 'Wildlife', label: 'Wildlife' },
  { value: 'City', label: 'City' },
  { value: 'Photography', label: 'Photography' },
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

export default function GuideFilters({
  specialization = '',
  specializationOptions = [],
  language,
  languageOptions,
  minExperience,
  maxPrice,
  minRating,
  sort,
  onSpecializationChange,
  onLanguageChange,
  onExperienceChange,
  onMaxPriceChange,
  onRatingChange,
  onSortChange,
  onClear,
  inline = false,
}) {
  const rootRef = useRef(null)
  const [openMenu, setOpenMenu] = useState(null)
  const baseId = useId()

  const specOptions =
    specializationOptions.length > 0
      ? [
          { value: '', label: 'Any specialization' },
          ...specializationOptions.map((s) => ({
            value: s.name || s.value || s,
            label: s.name || s.label || s.value || s,
          })),
        ]
      : DEFAULT_SPECS

  const activeTags = [
    ...(specialization
      ? [
          {
            key: 'spec',
            label: specialization,
            clear: () => onSpecializationChange?.(''),
          },
        ]
      : []),
    ...(language
      ? [{ key: 'lang', label: language, clear: () => onLanguageChange('') }]
      : []),
    ...(minExperience
      ? [
          {
            key: 'exp',
            label: `${minExperience}+ yrs experience`,
            clear: () => onExperienceChange(''),
          },
        ]
      : []),
    ...(maxPrice
      ? [
          {
            key: 'price',
            label: `≤ NPR ${Number(maxPrice).toLocaleString()}/day`,
            clear: () => onMaxPriceChange(''),
          },
        ]
      : []),
    ...(minRating
      ? [{ key: 'rating', label: `${minRating}+ rating`, clear: () => onRatingChange('') }]
      : []),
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

  const languageLabel =
    languageOptions.find((o) => o.value === language)?.label || 'Language'
  const specializationLabel =
    specOptions.find((o) => o.value === specialization)?.label || 'Specialization'

  return (
    <div
      ref={rootRef}
      className={
        inline ? 'gd-hotel-filters-inline gd-guides-filters-inline' : 'border-b border-line bg-white'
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
            id={`${baseId}-spec`}
            label={specialization ? specializationLabel : 'Specialization'}
            icon={Compass}
            open={openMenu === 'spec'}
            active={Boolean(specialization)}
            badge={specialization ? 1 : 0}
            onToggle={() => toggleMenu('spec')}
          >
            <p className="gd-hotel-filter-panel-title">Specialization</p>
            <div className="gd-hotel-filter-option-list" role="listbox">
              {specOptions.map((opt) => (
                <OptionRow
                  key={opt.value || 'any-spec'}
                  selected={specialization === opt.value}
                  onClick={() => {
                    onSpecializationChange?.(opt.value)
                    setOpenMenu(null)
                  }}
                >
                  {opt.label}
                </OptionRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-lang`}
            label={language ? languageLabel : 'Language'}
            icon={Languages}
            open={openMenu === 'lang'}
            active={Boolean(language)}
            badge={language ? 1 : 0}
            onToggle={() => toggleMenu('lang')}
          >
            <p className="gd-hotel-filter-panel-title">Language</p>
            <div className="gd-hotel-filter-option-list" role="listbox">
              {languageOptions.map((opt) => (
                <OptionRow
                  key={opt.value || 'any-lang'}
                  selected={language === opt.value}
                  onClick={() => {
                    onLanguageChange(opt.value)
                    setOpenMenu(null)
                  }}
                >
                  {opt.label}
                </OptionRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-exp`}
            label={minExperience ? `${minExperience}+ yrs` : 'Experience'}
            icon={Briefcase}
            open={openMenu === 'exp'}
            active={Boolean(minExperience)}
            badge={minExperience ? 1 : 0}
            onToggle={() => toggleMenu('exp')}
          >
            <p className="gd-hotel-filter-panel-title">Minimum experience</p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {EXPERIENCE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onExperienceChange(preset.value)}
                  className={`gd-hotel-filter-preset ${
                    minExperience === preset.value ? 'is-active' : ''
                  }`.trim()}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              type="number"
              min="0"
              value={minExperience}
              onChange={(e) => onExperienceChange(e.target.value)}
              placeholder="Custom years e.g. 7"
              className="h-10 w-full rounded-gd-lg border border-line px-3 text-[13px] outline-none focus:border-brand"
            />
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-price`}
            label={
              maxPrice
                ? `≤ NPR ${Number(maxPrice).toLocaleString()}`
                : 'Daily rate'
            }
            icon={Wallet}
            open={openMenu === 'price'}
            active={Boolean(maxPrice)}
            badge={maxPrice ? 1 : 0}
            onToggle={() => toggleMenu('price')}
          >
            <p className="gd-hotel-filter-panel-title">Max daily rate (NPR)</p>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {PRICE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onMaxPriceChange(preset.value)}
                  className={`gd-hotel-filter-preset ${
                    maxPrice === preset.value ? 'is-active' : ''
                  }`.trim()}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => onMaxPriceChange(e.target.value)}
              placeholder="Custom max e.g. 9000"
              className="h-10 w-full rounded-gd-lg border border-line px-3 text-[13px] outline-none focus:border-brand"
            />
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-rating`}
            label={minRating ? `${minRating}+ stars` : 'Rating'}
            icon={Star}
            open={openMenu === 'rating'}
            active={Boolean(minRating)}
            badge={minRating ? 1 : 0}
            onToggle={() => toggleMenu('rating')}
          >
            <p className="gd-hotel-filter-panel-title">Minimum rating</p>
            <div className="gd-hotel-filter-option-list" role="listbox">
              {RATING_OPTIONS.map((opt) => (
                <OptionRow
                  key={opt.value || 'any-rating'}
                  selected={minRating === opt.value}
                  onClick={() => {
                    onRatingChange(opt.value)
                    setOpenMenu(null)
                  }}
                >
                  {opt.label}
                </OptionRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-sort`}
            label={
              SORT_OPTIONS.find((o) => o.value === sort)?.label || 'Sort'
            }
            icon={ArrowUpDown}
            open={openMenu === 'sort'}
            active={sort !== 'recommended'}
            badge={sort !== 'recommended' ? 1 : 0}
            onToggle={() => toggleMenu('sort')}
          >
            <p className="gd-hotel-filter-panel-title">Sort guides</p>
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
