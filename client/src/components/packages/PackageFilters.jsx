const TRIP_TYPES = [
  'Adventure',
  'Cultural',
  'Nature & Scenic',
  'Family Friendly',
  'Honeymoon',
  'Luxury',
]

export default function PackageFilters({
  selectedTripTypes = [],
  onToggleTripType,
  onClearTripTypes,
}) {
  return (
    <div className="gd-pkg-types" role="group" aria-label="Trip type">
      <button
        type="button"
        className={`gd-pkg-type ${selectedTripTypes.length === 0 ? 'is-on' : ''}`.trim()}
        onClick={() => {
          if (selectedTripTypes.length) onClearTripTypes()
        }}
      >
        All trips
      </button>
      {TRIP_TYPES.map((type) => (
        <button
          key={type}
          type="button"
          className={`gd-pkg-type ${selectedTripTypes.includes(type) ? 'is-on' : ''}`.trim()}
          onClick={() => onToggleTripType(type)}
        >
          {type}
        </button>
      ))}
    </div>
  )
}
