import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import HotelsHero from '../components/hotels/HotelsHero'
import HotelFilters from '../components/hotels/HotelFilters'
import HotelGrid from '../components/hotels/HotelGrid'
import NewsletterBanner from '../components/destinations/NewsletterBanner'
import { resolveApiUrl } from '../utils/api'

export default function HotelsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState({
    destination: searchParams.get('q') || searchParams.get('destination') || '',
    checkIn: searchParams.get('availableFrom') || '',
    checkOut: searchParams.get('checkOut') || '',
    guests: '2-1',
  })
  const [selectedDestination, setSelectedDestination] = useState(
    searchParams.get('destination') || ''
  )
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState(
    searchParams.get('maxPrice') || ''
  )
  const [selectedStars, setSelectedStars] = useState([])
  const [selectedTypes, setSelectedTypes] = useState([])
  const [selectedAmenities, setSelectedAmenities] = useState([])
  const [selectedRoomTypes, setSelectedRoomTypes] = useState([])
  const [sort, setSort] = useState('recommended')
  const [view, setView] = useState('grid')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({
    items: [],
    total: 0,
    pages: 1,
    filters: { destinations: [], propertyTypes: [], amenities: [], roomTypes: [] },
  })

  const fetchHotels = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '8',
        sort,
      })
      if (minPrice !== '' && minPrice != null) params.set('minPrice', String(minPrice))
      if (maxPrice !== '' && maxPrice != null) params.set('maxPrice', String(maxPrice))

      const q = search.destination.trim()
      if (q) params.set('q', q)
      if (selectedDestination) params.set('destination', selectedDestination)
      if (selectedStars.length) params.set('stars', selectedStars.join(','))
      if (selectedTypes.length) {
        params.set('propertyType', selectedTypes.join(','))
      }
      if (selectedAmenities.length) {
        params.set('amenities', selectedAmenities.join(','))
      }
      if (selectedRoomTypes.length) {
        params.set('roomType', selectedRoomTypes.join(','))
      }
      if (search.checkIn) params.set('availableFrom', search.checkIn)
      if (search.checkOut) params.set('availableTo', search.checkOut)

      const res = await fetch(resolveApiUrl(`/api/hotels?${params.toString()}`))
      if (!res.ok) throw new Error('Failed to load hotels')
      const json = await res.json()
      setData({
        items: json.items || [],
        total: json.total || 0,
        pages: json.pages || 1,
        filters: json.filters || {
          destinations: [],
          propertyTypes: [],
          amenities: [],
          roomTypes: [],
        },
      })
    } catch {
      setData((prev) => ({ ...prev, items: [], total: 0, pages: 1 }))
    } finally {
      setLoading(false)
    }
  }, [
    page,
    sort,
    search.destination,
    search.checkIn,
    search.checkOut,
    selectedDestination,
    minPrice,
    maxPrice,
    selectedStars,
    selectedTypes,
    selectedAmenities,
    selectedRoomTypes,
  ])

  useEffect(() => {
    fetchHotels()
  }, [fetchHotels])

  useEffect(() => {
    const dest = searchParams.get('destination')
    const q = searchParams.get('q')
    const from = searchParams.get('availableFrom')
    const priceCap = searchParams.get('maxPrice')

    if (dest || q) {
      const value = q || dest || ''
      setSelectedDestination(dest || '')
      setSearch((prev) => ({
        ...prev,
        destination: value,
        checkIn: from || prev.checkIn,
      }))
    }
    if (from) {
      setSearch((prev) => ({ ...prev, checkIn: from }))
    }
    if (priceCap && !Number.isNaN(Number(priceCap))) {
      setMaxPrice(priceCap)
    }
    setPage(1)
  }, [searchParams])

  const clearFilters = () => {
    setSearch((prev) => ({
      ...prev,
      destination: '',
      checkIn: '',
      checkOut: '',
    }))
    setSelectedDestination('')
    setMinPrice('')
    setMaxPrice('')
    setSelectedStars([])
    setSelectedTypes([])
    setSelectedAmenities([])
    setSelectedRoomTypes([])
    setSort('recommended')
    setPage(1)
    setSearchParams({})
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main>
        <HotelsHero
          destination={search.destination}
          checkIn={search.checkIn}
          checkOut={search.checkOut}
          guests={search.guests}
          onChange={(field, value) =>
            setSearch((prev) => ({ ...prev, [field]: value }))
          }
          onSearch={() => {
            setSelectedDestination('')
            setPage(1)
            fetchHotels()
          }}
        />

        <section className="gd-section bg-surface">
          <Container wide>
            <HotelGrid
              items={data.items}
              total={data.total}
              page={page}
              pages={data.pages}
              sort={sort}
              view={view}
              filters={
                <HotelFilters
                  inline
                  destinations={data.filters.destinations || []}
                  selectedDestination={selectedDestination}
                  minPrice={minPrice}
                  maxPrice={maxPrice}
                  selectedStars={selectedStars}
                  selectedTypes={selectedTypes}
                  selectedAmenities={selectedAmenities}
                  selectedRoomTypes={selectedRoomTypes}
                  amenityOptions={data.filters.amenities}
                  roomTypeOptions={data.filters.roomTypes}
                  onDestinationChange={(value) => {
                    setSelectedDestination(value)
                    setPage(1)
                  }}
                  onPriceChange={(min, max) => {
                    setMinPrice(min)
                    setMaxPrice(max)
                    setPage(1)
                  }}
                  onToggleStar={(star) => {
                    setSelectedStars((prev) =>
                      prev.includes(star)
                        ? prev.filter((s) => s !== star)
                        : [...prev, star]
                    )
                    setPage(1)
                  }}
                  onToggleType={(type) => {
                    setSelectedTypes((prev) =>
                      prev.includes(type)
                        ? prev.filter((t) => t !== type)
                        : [...prev, type]
                    )
                    setPage(1)
                  }}
                  onToggleAmenity={(amenity) => {
                    setSelectedAmenities((prev) =>
                      prev.includes(amenity)
                        ? prev.filter((a) => a !== amenity)
                        : [...prev, amenity]
                    )
                    setPage(1)
                  }}
                  onToggleRoomType={(type) => {
                    setSelectedRoomTypes((prev) =>
                      prev.includes(type)
                        ? prev.filter((t) => t !== type)
                        : [...prev, type]
                    )
                    setPage(1)
                  }}
                  onClear={clearFilters}
                />
              }
              onSortChange={(value) => {
                setSort(value)
                setPage(1)
              }}
              onViewChange={setView}
              onPageChange={setPage}
              loading={loading}
            />
          </Container>
        </section>

        <NewsletterBanner />
      </main>
    </div>
  )
}
