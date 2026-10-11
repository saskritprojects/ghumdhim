import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import GuidesHero from '../components/guides/GuidesHero'
import GuideFilters from '../components/guides/GuideFilters'
import GuideGrid from '../components/guides/GuideGrid'
import GuidesContactBanner from '../components/guides/GuidesContactBanner'
import { resolveApiUrl } from '../utils/api'

const FALLBACK_SPECS = [
  { name: 'Trekking', label: 'Trekking Guides', count: 0 },
  { name: 'Cultural', label: 'Cultural Guides', count: 0 },
  { name: 'Adventure', label: 'Adventure Guides', count: 0 },
  { name: 'Wildlife', label: 'Wildlife Guides', count: 0 },
  { name: 'City', label: 'City Guides', count: 0 },
  { name: 'Photography', label: 'Photography Guides', count: 0 },
]

const LANGUAGE_OPTIONS = [
  { value: '', label: 'Any language' },
  { value: 'English', label: 'English' },
  { value: 'Nepali', label: 'Nepali' },
  { value: 'Hindi', label: 'Hindi' },
  { value: 'Chinese', label: 'Chinese' },
  { value: 'French', label: 'French' },
  { value: 'German', label: 'German' },
]

function scrollToResults() {
  document
    .getElementById('guides-results')
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function GuidesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [specialization, setSpecialization] = useState(
    searchParams.get('specialization') || ''
  )
  const [language, setLanguage] = useState(searchParams.get('language') || '')
  const [minExperience, setMinExperience] = useState(
    searchParams.get('minExperience') || ''
  )
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '')
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '')
  const [sort, setSort] = useState(searchParams.get('sort') || 'recommended')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({
    items: [],
    total: 0,
    pages: 1,
    filters: { specializations: FALLBACK_SPECS, languages: [] },
  })

  const syncParams = useCallback(
    (patch = {}) => {
      const next = {
        q: patch.q !== undefined ? patch.q : query.trim(),
        specialization:
          patch.specialization !== undefined ? patch.specialization : specialization,
        language: patch.language !== undefined ? patch.language : language,
        minExperience:
          patch.minExperience !== undefined ? patch.minExperience : minExperience,
        maxPrice: patch.maxPrice !== undefined ? patch.maxPrice : maxPrice,
        minRating: patch.minRating !== undefined ? patch.minRating : minRating,
        sort: patch.sort !== undefined ? patch.sort : sort,
      }

      const params = new URLSearchParams()
      if (next.q) params.set('q', next.q)
      if (next.specialization) params.set('specialization', next.specialization)
      if (next.language) params.set('language', next.language)
      if (next.minExperience) params.set('minExperience', next.minExperience)
      if (next.maxPrice) params.set('maxPrice', next.maxPrice)
      if (next.minRating) params.set('minRating', next.minRating)
      if (next.sort && next.sort !== 'recommended') params.set('sort', next.sort)
      setSearchParams(params)
    },
    [query, specialization, language, minExperience, maxPrice, minRating, sort, setSearchParams]
  )

  const fetchGuides = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '8',
        sort,
      })
      if (query.trim()) params.set('q', query.trim())
      if (specialization) params.set('specialization', specialization)
      if (language) params.set('language', language)
      if (minExperience) params.set('minExperience', minExperience)
      if (maxPrice) params.set('maxPrice', maxPrice)
      if (minRating) params.set('minRating', minRating)

      const res = await fetch(resolveApiUrl(`/api/guides?${params.toString()}`))
      if (!res.ok) throw new Error('Failed to load guides')
      const json = await res.json()
      setData({
        items: json.items || [],
        total: json.total || 0,
        pages: json.pages || 1,
        filters: json.filters || { specializations: FALLBACK_SPECS },
      })
    } catch {
      setData((prev) => ({ ...prev, items: [], total: 0, pages: 1 }))
    } finally {
      setLoading(false)
    }
  }, [
    page,
    query,
    specialization,
    language,
    minExperience,
    maxPrice,
    minRating,
    sort,
  ])

  useEffect(() => {
    fetchGuides()
  }, [fetchGuides])

  useEffect(() => {
    const q = searchParams.get('q')
    const spec = searchParams.get('specialization')
    if (q != null) setQuery(q)
    if (spec != null) setSpecialization(spec)
    else setSpecialization('')
    const lang = searchParams.get('language')
    if (lang != null) setLanguage(lang)
    const exp = searchParams.get('minExperience')
    if (exp != null) setMinExperience(exp)
    const price = searchParams.get('maxPrice')
    if (price != null) setMaxPrice(price)
    const rating = searchParams.get('minRating')
    if (rating != null) setMinRating(rating)
    const s = searchParams.get('sort')
    if (s) setSort(s)
    else setSort('recommended')
    setPage(1)
  }, [searchParams])

  const languageOptions =
    data.filters.languages?.length > 0
      ? [
          { value: '', label: 'Any language' },
          ...data.filters.languages.map((l) => ({ value: l, label: l })),
        ]
      : LANGUAGE_OPTIONS

  const clearFilters = () => {
    setSpecialization('')
    setLanguage('')
    setMinExperience('')
    setMaxPrice('')
    setMinRating('')
    setSort('recommended')
    setPage(1)
    syncParams({
      specialization: '',
      language: '',
      minExperience: '',
      maxPrice: '',
      minRating: '',
      sort: 'recommended',
    })
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main>
        <GuidesHero
          query={query}
          onChange={setQuery}
          onSearch={() => {
            setPage(1)
            syncParams({ q: query.trim() })
            scrollToResults()
          }}
        />

        <section className="gd-section bg-surface">
          <Container wide>
            <GuideGrid
              items={data.items}
              total={data.total}
              page={page}
              pages={data.pages}
              specialization={specialization}
              filters={
                <GuideFilters
                  inline
                  specialization={specialization}
                  specializationOptions={
                    data.filters.specializations || FALLBACK_SPECS
                  }
                  language={language}
                  languageOptions={languageOptions}
                  minExperience={minExperience}
                  maxPrice={maxPrice}
                  minRating={minRating}
                  sort={sort}
                  onSpecializationChange={(value) => {
                    setSpecialization(value)
                    setPage(1)
                    syncParams({ specialization: value })
                  }}
                  onLanguageChange={(value) => {
                    setLanguage(value)
                    setPage(1)
                    syncParams({ language: value })
                  }}
                  onExperienceChange={(value) => {
                    setMinExperience(value)
                    setPage(1)
                    syncParams({ minExperience: value })
                  }}
                  onMaxPriceChange={(value) => {
                    setMaxPrice(value)
                    setPage(1)
                    syncParams({ maxPrice: value })
                  }}
                  onRatingChange={(value) => {
                    setMinRating(value)
                    setPage(1)
                    syncParams({ minRating: value })
                  }}
                  onSortChange={(value) => {
                    setSort(value)
                    setPage(1)
                    syncParams({ sort: value })
                  }}
                  onClear={clearFilters}
                />
              }
              onPageChange={setPage}
              loading={loading}
            />
          </Container>
        </section>

        <GuidesContactBanner />
      </main>
    </div>
  )
}
