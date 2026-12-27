import { useState } from 'react'
import { apiFetch } from '../../utils/api'

export default function PlaceSearchField({
  token,
  value,
  onChange,
  placeholder = 'Search place name',
  mappedLabel = '',
  disabled = false,
  inputClassName = '',
}) {
  const [finding, setFinding] = useState(false)
  const [matches, setMatches] = useState([])
  const [error, setError] = useState('')
  const [mapped, setMapped] = useState(mappedLabel)

  const find = async () => {
    const q = String(value || '').trim()
    if (!q) {
      setError('Enter a place name to search')
      return
    }
    setFinding(true)
    setError('')
    const { ok, data } = await apiFetch(
      `/api/weather/geocode?q=${encodeURIComponent(q)}`,
      { token }
    )
    setFinding(false)
    if (!ok) {
      setMatches([])
      setMapped('')
      setError(data?.message || 'Could not find that place')
      return
    }
    const items = data?.items || []
    setMatches(items)
    const best = data?.best || items[0]
    if (best?.name) {
      onChange?.(best.name)
      setMapped(best.name)
    }
  }

  return (
    <div className="gd-place-search">
      <div className="gd-place-search-row">
        <input
          className={inputClassName}
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => {
            setMapped('')
            setMatches([])
            setError('')
            onChange?.(e.target.value)
          }}
        />
        <button
          type="button"
          className="gd-ops-btn is-ghost"
          disabled={disabled || finding}
          onClick={find}
        >
          {finding ? 'Finding…' : 'Find on map'}
        </button>
      </div>
      {mapped ? <p className="gd-place-search-ok">Mapped to {mapped}</p> : null}
      {error ? <p className="gd-place-search-error">{error}</p> : null}
      {matches.length > 1 ? (
        <div className="gd-place-search-list">
          {matches.map((match) => (
            <button
              type="button"
              key={`${match.name}-${match.latitude}-${match.longitude}`}
              onClick={() => {
                onChange?.(match.name)
                setMapped(match.name)
                setMatches([])
              }}
            >
              {match.name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
