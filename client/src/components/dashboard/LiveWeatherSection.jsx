import { useEffect, useState } from 'react'
import { CloudSun, Droplets, Wind, Sparkles } from 'lucide-react'
import { apiFetch } from '../../utils/api'
import { weatherCodeLabel } from '../../utils/travel'
import { useUserLocation } from '../../context/LocationContext'

export default function LiveWeatherSection() {
  const { lat, lng, placeName } = useUserLocation()
  const [weather, setWeather] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      if (lat == null || lng == null) {
        setWeather(null)
        setError('Turn on location to load live weather for your area.')
        setLoading(false)
        return
      }
      const params = new URLSearchParams()
      params.set('lat', String(lat))
      params.set('lng', String(lng))
      if (placeName) params.set('place', placeName)
      const { ok, data } = await apiFetch(`/api/weather?${params}`)
      if (cancelled) return
      if (ok && data?.current) {
        setWeather(data)
      } else {
        setWeather(null)
        setError(data?.message || 'Live weather is unavailable right now.')
      }
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [lat, lng, placeName])

  const current = weather?.current
  const label = weather?.label || weatherCodeLabel(current?.weather_code)
  const days = (weather?.daily?.time || []).slice(0, 5)

  return (
    <section className="gd-tdash-weather mt-5" aria-labelledby="live-weather-heading">
      <div className="gd-tdash-weather-head">
        <div>
          <p className="gd-tdash-weather-kicker">
            <CloudSun className="h-3.5 w-3.5" />
            Live forecast
          </p>
          <h2 id="live-weather-heading">
            Weather in {weather?.place || placeName || 'your area'}
          </h2>
          <p>Readings from Open-Meteo, with travel advice grounded in those numbers.</p>
        </div>
        {weather?.observedAt ? (
          <span className="gd-tdash-weather-updated">Updated {weather.observedAt.replace('T', ' ')}</span>
        ) : null}
      </div>

      {loading ? (
        <p className="gd-tdash-weather-status">Loading live weather…</p>
      ) : error ? (
        <p className="gd-tdash-weather-status">{error}</p>
      ) : (
        <div className="gd-tdash-weather-body">
          <div className="gd-tdash-weather-now">
            <strong>
              {current?.temperature_2m != null ? `${current.temperature_2m}°C` : '—'}
            </strong>
            <span>{label}</span>
            <ul>
              {current?.apparent_temperature != null ? (
                <li>Feels like {current.apparent_temperature}°C</li>
              ) : null}
              {current?.relative_humidity_2m != null ? (
                <li>
                  <Droplets className="h-3.5 w-3.5" />
                  {current.relative_humidity_2m}% humidity
                </li>
              ) : null}
              {current?.wind_speed_10m != null ? (
                <li>
                  <Wind className="h-3.5 w-3.5" />
                  {current.wind_speed_10m} km/h wind
                </li>
              ) : null}
            </ul>
          </div>

          <div className="gd-tdash-weather-advice">
            <p>
              <Sparkles className="h-3.5 w-3.5" />
              {weather?.adviceProvider === 'gemini' ? 'AI travel note' : 'Travel note'}
            </p>
            <span>{weather?.suggestion}</span>
          </div>

          {days.length ? (
            <div className="gd-tdash-weather-days">
              {days.map((day, i) => (
                <div key={day}>
                  <small>
                    {new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
                      weekday: 'short',
                    })}
                  </small>
                  <b>
                    {weather.daily.temperature_2m_max?.[i] != null
                      ? `${Math.round(weather.daily.temperature_2m_max[i])}°`
                      : '—'}
                  </b>
                  <em>
                    {weather.daily.temperature_2m_min?.[i] != null
                      ? `${Math.round(weather.daily.temperature_2m_min[i])}°`
                      : ''}
                  </em>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
