import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import ActivitiesHero from '../components/activities/ActivitiesHero'
import ActivityFilters from '../components/activities/ActivityFilters'
import ActivityGrid from '../components/activities/ActivityGrid'
import NewsletterBanner from '../components/destinations/NewsletterBanner'
import { resolveApiUrl } from '../utils/api'

export default function ActivitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState({
    query: searchParams.get('q') || '',
    destination: searchParams.get('destination') || '',
    category: searchParams.get('category') || '',
    difficulty: searchParams.get('difficulty') || '',
  })
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get('category') || ''
  )
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [selectedDurations, setSelectedDurations] = useState([])
  const [sort, setSort] = useState('recommended')
  const [page, setPage] = useState(
    Math.max(1, Number(searchParams.get('page') || 1))
  )
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({
    items: [],
    total: 0,
    pages: 1,
    filters: {
      destinations: [],
      categories: [],
      difficulties: ['Easy', 'Moderate', 'Challenging', 'Extreme'],
    },
  })

  const fetchActivities = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '8',
        sort,
      })
      if (minPrice !== '' && minPrice != null) params.set('minPrice', String(minPrice))
      if (maxPrice !== '' && maxPrice != null) params.set('maxPrice', String(maxPrice))

      if (search.query.trim()) params.set('q', search.query.trim())
      if (search.destination) params.set('destination', search.destination)
      const category = selectedCategory || search.category
      if (category) params.set('category', category)
      if (search.difficulty) params.set('difficulty', search.difficulty)
      if (selectedDurations.length) {
        params.set('duration', selectedDurations.join(','))
      }

      const res = await fetch(resolveApiUrl(`/api/activities?${params.toString()}`))
      if (!res.ok) throw new Error('Failed to load activities')
      const json = await res.json()
      setData({
        items: json.items || [],
        total: json.total || 0,
        pages: json.pages || 1,
        filters: json.filters || {
          destinations: [],
          categories: [],
          difficulties: [],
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
    search,
    selectedCategory,
    minPrice,
    maxPrice,
    selectedDurations,
  ])

  useEffect(() => {
    fetchActivities()
  }, [fetchActivities])

  useEffect(() => {
    const category = searchParams.get('category')
    const destination = searchParams.get('destination')
    const q = searchParams.get('q')
    if (category) {
      setSelectedCategory(category)
      setSearch((prev) => ({ ...prev, category }))
    }
    if (destination || q) {
      setSearch((prev) => ({
        ...prev,
        destination: destination || prev.destination,
        query: q || prev.query,
      }))
    }
  }, [searchParams])

  const clearFilters = () => {
    setSearch({ query: '', destination: '', category: '', difficulty: '' })
    setSelectedCategory('')
    setMinPrice('')
    setMaxPrice('')
    setSelectedDurations([])
    setSort('recommended')
    setPage(1)
    setSearchParams({})
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main>
        <ActivitiesHero
          query={search.query}
          destination={search.destination}
          category={search.category}
          difficulty={search.difficulty}
          destinations={data.filters.destinations || []}
          categories={data.filters.categories || []}
          difficulties={data.filters.difficulties || []}
          onChange={(field, value) => {
            setSearch((prev) => ({ ...prev, [field]: value }))
            if (field === 'category') setSelectedCategory(value)
          }}
          onSearch={() => {
            setPage(1)
            setSelectedCategory(search.category)
            fetchActivities()
          }}
        />

        <section className="gd-section bg-surface">
          <Container wide>
            <ActivityGrid
              items={data.items}
              total={data.total}
              page={page}
              pages={data.pages}
              category={selectedCategory}
              filters={
                <ActivityFilters
                  inline
                  destinations={data.filters.destinations || []}
                  categories={data.filters.categories || []}
                  difficulties={data.filters.difficulties || []}
                  destination={search.destination}
                  difficulty={search.difficulty}
                  minPrice={minPrice}
                  maxPrice={maxPrice}
                  selectedDurations={selectedDurations}
                  sort={sort}
                  selectedCategory={selectedCategory}
                  onCategoryChange={(value) => {
                    setSelectedCategory(value)
                    setSearch((prev) => ({ ...prev, category: value }))
                    setPage(1)
                  }}
                  onDestinationChange={(value) => {
                    setSearch((prev) => ({ ...prev, destination: value }))
                    setPage(1)
                  }}
                  onDifficultyChange={(value) => {
                    setSearch((prev) => ({ ...prev, difficulty: value }))
                    setPage(1)
                  }}
                  onPriceChange={(min, max) => {
                    setMinPrice(min)
                    setMaxPrice(max)
                    setPage(1)
                  }}
                  onToggleDuration={(id) => {
                    setSelectedDurations((prev) =>
                      prev.includes(id)
                        ? prev.filter((d) => d !== id)
                        : [...prev, id]
                    )
                    setPage(1)
                  }}
                  onSortChange={(value) => {
                    setSort(value)
                    setPage(1)
                  }}
                  onClear={clearFilters}
                />
              }
              onPageChange={(next) => {
                setPage(next)
                const nextParams = new URLSearchParams(searchParams)
                if (next <= 1) nextParams.delete('page')
                else nextParams.set('page', String(next))
                setSearchParams(nextParams, { replace: true })
              }}
              loading={loading}
            />
          </Container>
        </section>

        <NewsletterBanner />
      </main>
    </div>
  )
}
