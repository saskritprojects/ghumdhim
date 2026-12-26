import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import DestinationsHero from '../components/destinations/DestinationsHero'
import DestinationFilters from '../components/destinations/DestinationFilters'
import DestinationGrid from '../components/destinations/DestinationGrid'
import NewsletterBanner from '../components/destinations/NewsletterBanner'
import { resolveApiUrl } from '../utils/api'

const defaultFilters = {
  provinces: [],
  popularFor: [
    'Nature & Scenic Views',
    'Adventure',
    'Wildlife',
    'Culture & Heritage',
    'Trekking',
  ],
  months: [],
}

export default function DestinationsPage() {
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [region, setRegion] = useState('')
  const [selectedPopularFor, setSelectedPopularFor] = useState([])
  const [selectedInterests, setSelectedInterests] = useState(() => {
    const interest = searchParams.get('interest')
    return interest ? interest.split(',').map((s) => s.trim()).filter(Boolean) : []
  })
  const [maxBudget, setMaxBudget] = useState(searchParams.get('maxBudget') || '')
  const [month, setMonth] = useState(searchParams.get('month') || '')
  const [sort, setSort] = useState('popular')
  const [view, setView] = useState('grid')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({
    items: [],
    total: 0,
    pages: 1,
    filters: defaultFilters,
  })

  const fetchDestinations = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '8',
        sort,
      })
      if (query.trim()) params.set('q', query.trim())
      if (region) params.set('province', region)
      if (selectedPopularFor.length) {
        params.set('popularFor', selectedPopularFor.join(','))
      }
      if (selectedInterests.length) {
        params.set('interest', selectedInterests.join(','))
      }
      if (maxBudget) params.set('maxBudget', maxBudget)
      if (month) params.set('month', month)

      const res = await fetch(resolveApiUrl(`/api/destinations?${params.toString()}`), {
        cache: 'no-store',
      })
      if (!res.ok) throw new Error('Failed to load destinations')
      const json = await res.json()
      setData({
        items: json.items || [],
        total: json.total || 0,
        pages: json.pages || 1,
        filters: json.filters || defaultFilters,
      })
    } catch {
      setData((prev) => ({ ...prev, items: [], total: 0, pages: 1 }))
    } finally {
      setLoading(false)
    }
  }, [
    page,
    sort,
    query,
    region,
    selectedPopularFor,
    selectedInterests,
    maxBudget,
    month,
  ])

  useEffect(() => {
    fetchDestinations()
  }, [fetchDestinations])

  useEffect(() => {
    const q = searchParams.get('q')
    const interest = searchParams.get('interest')
    const budget = searchParams.get('maxBudget')
    const monthParam = searchParams.get('month')

    if (q != null) setQuery(q)
    if (interest) {
      setSelectedInterests(
        interest.split(',').map((s) => s.trim()).filter(Boolean)
      )
    }
    if (budget != null) setMaxBudget(budget)
    if (monthParam != null) setMonth(monthParam)
    setPage(1)
  }, [searchParams])

  const togglePopularFor = (tag) => {
    setSelectedPopularFor((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
  }

  const toggleInterest = (tag) => {
    setSelectedInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
  }

  const clearFilters = () => {
    setQuery('')
    setRegion('')
    setSelectedPopularFor([])
    setSelectedInterests([])
    setMaxBudget('')
    setMonth('')
    setSort('popular')
    setPage(1)
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main>
        <DestinationsHero
          query={query}
          region={region}
          regions={data.filters.provinces || []}
          onQueryChange={setQuery}
          onRegionChange={(value) => {
            setRegion(value)
            setPage(1)
          }}
          onSearch={() => {
            setPage(1)
            fetchDestinations()
          }}
        />

        <section className="gd-section bg-bg">
          <Container wide>
            <div className="grid gap-gd-6 lg:grid-cols-[240px_1fr] xl:grid-cols-[260px_1fr]">
              <DestinationFilters
                popularForOptions={data.filters.popularFor || []}
                selectedPopularFor={selectedPopularFor}
                selectedInterests={selectedInterests}
                maxBudget={maxBudget}
                month={month}
                monthOptions={data.filters.months}
                onTogglePopularFor={togglePopularFor}
                onToggleInterest={toggleInterest}
                onMaxBudgetChange={setMaxBudget}
                onMonthChange={setMonth}
                onClear={clearFilters}
                onApply={() => {
                  setPage(1)
                  fetchDestinations()
                }}
              />

              <DestinationGrid
                items={data.items}
                total={data.total}
                page={page}
                pages={data.pages}
                sort={sort}
                view={view}
                onSortChange={(value) => {
                  setSort(value)
                  setPage(1)
                }}
                onViewChange={setView}
                onPageChange={setPage}
                loading={loading}
              />
            </div>
          </Container>
        </section>

        <NewsletterBanner />
      </main>
    </div>
  )
}
