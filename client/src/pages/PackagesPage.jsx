import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import PackagesHero from '../components/packages/PackagesHero'
import PackageFilters from '../components/packages/PackageFilters'
import PackageGrid from '../components/packages/PackageGrid'
import CustomTripBanner from '../components/packages/CustomTripBanner'
import { resolveApiUrl } from '../utils/api'

export default function PackagesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState({
    destination: searchParams.get('destination') || '',
    duration: searchParams.get('duration') || '',
    travelers: searchParams.get('travelers') || '2',
  })
  const [selectedDestinations, setSelectedDestinations] = useState(
    searchParams.get('destination')
      ? [searchParams.get('destination')]
      : []
  )
  const [selectedDurations, setSelectedDurations] = useState(
    searchParams.get('duration') ? [searchParams.get('duration')] : []
  )
  const [selectedTripTypes, setSelectedTripTypes] = useState(() => {
    const tripType = searchParams.get('tripType')
    return tripType ? [tripType] : []
  })
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState(
    searchParams.get('maxPrice') || ''
  )
  const [sort, setSort] = useState('recommended')
  const [page, setPage] = useState(
    Math.max(1, Number(searchParams.get('page') || 1))
  )
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({
    items: [],
    total: 0,
    pages: 1,
    filters: { destinations: [], tripTypes: [] },
  })

  const fetchPackages = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '8',
        sort,
        travelers: search.travelers,
      })
      if (minPrice !== '' && minPrice != null) params.set('minPrice', String(minPrice))
      if (maxPrice !== '' && maxPrice != null) params.set('maxPrice', String(maxPrice))

      const q = search.destination.trim()
      if (selectedDestinations.length) {
        params.set('destination', selectedDestinations.join(','))
      } else if (q) {
        params.set('q', q)
      }

      const durations =
        selectedDurations.length > 0
          ? selectedDurations
          : search.duration
            ? [search.duration]
            : []
      if (durations.length) params.set('duration', durations.join(','))
      if (selectedTripTypes.length) {
        params.set('tripType', selectedTripTypes.join(','))
      }

      const res = await fetch(resolveApiUrl(`/api/packages?${params.toString()}`))
      if (!res.ok) throw new Error('Failed to load packages')
      const json = await res.json()
      setData({
        items: json.items || [],
        total: json.total || 0,
        pages: json.pages || 1,
        filters: json.filters || { destinations: [], tripTypes: [] },
      })
    } catch {
      setData((prev) => ({ ...prev, items: [], total: 0, pages: 1 }))
    } finally {
      setLoading(false)
    }
  }, [
    page,
    sort,
    search,
    selectedDestinations,
    selectedDurations,
    selectedTripTypes,
    minPrice,
    maxPrice,
  ])

  useEffect(() => {
    fetchPackages()
  }, [fetchPackages])

  useEffect(() => {
    const dest = searchParams.get('destination')
    const tripType = searchParams.get('tripType')
    const travelers = searchParams.get('travelers')
    const priceCap = searchParams.get('maxPrice')

    if (dest) {
      setSearch((prev) => ({ ...prev, destination: dest }))
      setSelectedDestinations([dest])
    }
    if (tripType) setSelectedTripTypes([tripType])
    if (travelers) {
      setSearch((prev) => ({ ...prev, travelers }))
    }
    if (priceCap && !Number.isNaN(Number(priceCap))) {
      setMaxPrice(priceCap)
    }
    setPage(1)
  }, [searchParams])

  const toggleTripType = (value) => {
    setSelectedTripTypes((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    )
    setPage(1)
  }

  return (
    <div className="gd-pkg-page">
      <Navbar />
      <main>
        <PackagesHero
          destination={search.destination}
          duration={search.duration}
          travelers={search.travelers}
          onChange={(field, value) =>
            setSearch((prev) => ({ ...prev, [field]: value }))
          }
          onSearch={() => {
            if (search.duration) {
              setSelectedDurations([search.duration])
            } else {
              setSelectedDurations([])
            }
            setSelectedDestinations([])
            setPage(1)
            fetchPackages()
          }}
        />

        <section className="gd-pkg-shell">
          <Container wide>
            <PackageGrid
              items={data.items}
              total={data.total}
              page={page}
              pages={data.pages}
              sort={sort}
              maxPrice={maxPrice}
              filters={
                <PackageFilters
                  selectedTripTypes={selectedTripTypes}
                  onToggleTripType={toggleTripType}
                  onClearTripTypes={() => {
                    setSelectedTripTypes([])
                    setPage(1)
                  }}
                />
              }
              onSortChange={(value) => {
                setSort(value)
                setPage(1)
              }}
              onPriceChange={(min, max) => {
                setMinPrice(min)
                setMaxPrice(max)
                setPage(1)
              }}
              onPageChange={(next) => {
                setPage(next)
                const nextParams = new URLSearchParams(searchParams)
                if (next <= 1) nextParams.delete('page')
                else nextParams.set('page', String(next))
                setSearchParams(nextParams, { replace: true })
              }}
              loading={loading}
            />

            <CustomTripBanner />
          </Container>
        </section>
      </main>
    </div>
  )
}
