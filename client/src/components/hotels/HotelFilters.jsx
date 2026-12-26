import { useEffect, useId, useRef, useState } from 'react'
import {
  MapPin,
  Wallet,
  Star,
  Building2,
  Sparkles,
  BedDouble,
  ChevronDown,
  X,
  SlidersHorizontal,
} from 'lucide-react'

const STAR_OPTIONS = [5, 4, 3, 2, 1]
const PROPERTY_TYPES = [
  'Hotel',
  'Resort',
  'Boutique Hotel',
  'Guest House',
  'Homestay',
]
const DEFAULT_AMENITIES = ['WiFi', 'Parking', 'Breakfast', 'Pool', 'Hot water', 'AC']
const DEFAULT_ROOM_TYPES = [
  'Standard',
  'Single',
  'Double',
  'Twin',
  'Deluxe',
  'Suite',
  'Family',
  'Dorm',
]

const PRICE_PRESETS = [
  { label: 'Any budget', min: '', max: '' },
  { label: 'Under NPR 5k', min: '', max: 5000 },
  { label: 'NPR 5k – 10k', min: 5000, max: 10000 },
  { label: 'NPR 10k – 15k', min: 10000, max: 15000 },
  { label: 'Luxury 15k+', min: 15000, max: '' },
]

function Stars({ count }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-[#f5a623] text-xs">
      {Array.from({ length: count }).map((_, i) => (
        <span key={i}>★</span>
      ))}
    </span>
  )
}

function FilterMenu({ id, label, icon: Icon, open, active, badge, wide, onToggle, children }) {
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
        {badge > 0 && (
          <span className="gd-hotel-filter-badge">{badge}</span>
        )}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-60 transition ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <div
          id={id}
          className={`gd-hotel-filter-panel ${wide ? 'gd-hotel-filter-panel--wide' : ''}`.trim()}
          role="dialog"
        >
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

export default function HotelFilters({
  destinations,
  selectedDestination,
  minPrice,
  maxPrice,
  selectedStars,
  selectedTypes,
  selectedAmenities = [],
  selectedRoomTypes = [],
  amenityOptions,
  roomTypeOptions,
  onDestinationChange,
  onPriceChange,
  onToggleStar,
  onToggleType,
  onToggleAmenity,
  onToggleRoomType,
  onClear,
  inline = false,
}) {
  const rootRef = useRef(null)
  const [openMenu, setOpenMenu] = useState(null)
  const baseId = useId()

  const amenities = amenityOptions?.length ? amenityOptions : DEFAULT_AMENITIES
  const roomTypes = roomTypeOptions?.length ? roomTypeOptions : DEFAULT_ROOM_TYPES

  const priceActive = maxPrice !== '' && maxPrice != null || minPrice !== '' && minPrice != null

  const activeTags = [
    ...(selectedDestination
      ? [{ key: 'dest', label: selectedDestination, clear: () => onDestinationChange('') }]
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
    ...selectedStars.map((s) => ({
      key: `star-${s}`,
      label: `${s}★`,
      clear: () => onToggleStar(s),
    })),
    ...selectedTypes.map((t) => ({
      key: `type-${t}`,
      label: t,
      clear: () => onToggleType(t),
    })),
    ...selectedAmenities.map((a) => ({
      key: `amenity-${a}`,
      label: a,
      clear: () => onToggleAmenity(a),
    })),
    ...selectedRoomTypes.map((r) => ({
      key: `room-${r}`,
      label: r,
      clear: () => onToggleRoomType(r),
    })),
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

  const toggleMenu = (name) => {
    setOpenMenu((prev) => (prev === name ? null : name))
  }

  return (
    <div
      ref={rootRef}
      className={inline ? 'gd-hotel-filters-inline' : 'border-b border-line bg-panel'}
    >
      <div className={`flex flex-col gap-gd-3 ${inline ? '' : 'py-gd-3 sm:py-gd-4'}`}>
        <div
          className={`flex flex-wrap items-center gap-2 ${
            inline ? 'justify-center xl:justify-center' : ''
          }`}
        >
          {!inline && (
            <span className="mr-1 hidden items-center gap-1.5 text-[13px] font-semibold text-muted sm:inline-flex">
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </span>
          )}

          <FilterMenu
            id={`${baseId}-dest`}
            label={selectedDestination || 'Destination'}
            icon={MapPin}
            open={openMenu === 'dest'}
            active={Boolean(selectedDestination)}
            badge={selectedDestination ? 1 : 0}
            onToggle={() => toggleMenu('dest')}
          >
            <p className="gd-hotel-filter-panel-title">Destination</p>
            <div className="gd-hotel-filter-option-list" role="listbox">
              <OptionRow
                selected={!selectedDestination}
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
                  selected={selectedDestination === d.name}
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
            <p className="gd-hotel-filter-panel-title">Price per night (NPR)</p>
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
            id={`${baseId}-stars`}
            label="Star rating"
            icon={Star}
            open={openMenu === 'stars'}
            active={selectedStars.length > 0}
            badge={selectedStars.length}
            onToggle={() => toggleMenu('stars')}
          >
            <p className="gd-hotel-filter-panel-title">Star rating</p>
            <div className="space-y-0.5">
              {STAR_OPTIONS.map((star) => (
                <CheckRow
                  key={star}
                  checked={selectedStars.includes(star)}
                  onChange={() => onToggleStar(star)}
                >
                  <span className="flex items-center gap-2">
                    <Stars count={star} />
                    {star} star & up
                  </span>
                </CheckRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-type`}
            label="Property"
            icon={Building2}
            open={openMenu === 'type'}
            active={selectedTypes.length > 0}
            badge={selectedTypes.length}
            onToggle={() => toggleMenu('type')}
          >
            <p className="gd-hotel-filter-panel-title">Property type</p>
            <div className="space-y-0.5">
              {PROPERTY_TYPES.map((type) => (
                <CheckRow
                  key={type}
                  checked={selectedTypes.includes(type)}
                  onChange={() => onToggleType(type)}
                >
                  {type}
                </CheckRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-amenities`}
            label="Amenities"
            icon={Sparkles}
            open={openMenu === 'amenities'}
            active={selectedAmenities.length > 0}
            badge={selectedAmenities.length}
            wide
            onToggle={() => toggleMenu('amenities')}
          >
            <p className="gd-hotel-filter-panel-title">Amenities</p>
            <div className="gd-hotel-filter-check-grid">
              {amenities.map((amenity) => (
                <CheckRow
                  key={amenity}
                  checked={selectedAmenities.includes(amenity)}
                  onChange={() => onToggleAmenity(amenity)}
                >
                  {amenity}
                </CheckRow>
              ))}
            </div>
          </FilterMenu>

          <FilterMenu
            id={`${baseId}-rooms`}
            label="Room type"
            icon={BedDouble}
            open={openMenu === 'rooms'}
            active={selectedRoomTypes.length > 0}
            badge={selectedRoomTypes.length}
            wide
            onToggle={() => toggleMenu('rooms')}
          >
            <p className="gd-hotel-filter-panel-title">Room type</p>
            <div className="gd-hotel-filter-check-grid">
              {roomTypes.map((type) => (
                <CheckRow
                  key={type}
                  checked={selectedRoomTypes.includes(type)}
                  onChange={() => onToggleRoomType(type)}
                >
                  {type}
                </CheckRow>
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
              Clear all
            </button>
          )}
        </div>

        {activeTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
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
