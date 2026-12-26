import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  MapPin,
  Building2,
  Users,
  Compass,
  Package,
  CalendarDays,
  UserRound,
  Wallet,
  Tags,
} from 'lucide-react'
import Button from '../ui/Button'
import Select from '../ui/Select'
import NumericPresetField from '../ui/NumericPresetField'
import { buildHomeSearchPath } from '../../utils/homeSearch'
import { useLanguage } from '../../context/LanguageContext'

const tabs = [
  { id: 'destinations', label: 'Destinations', icon: MapPin },
  { id: 'hotels', label: 'Hotels', icon: Building2 },
  { id: 'guides', label: 'Guides', icon: Users },
  { id: 'activities', label: 'Activities', icon: Compass },
  { id: 'packages', label: 'Packages', icon: Package },
]

const fieldHints = {
  destinations: 'Where do you want to go?',
  hotels: 'Search hotels by place',
  guides: 'Find guides by destination',
  activities: 'Search activities',
  packages: 'Browse trip packages',
}

const TRAVELER_PRESETS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
]

export default function SearchPanel() {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('destinations')
  const [location, setLocation] = useState('')
  const [category, setCategory] = useState('')
  const [budget, setBudget] = useState('')
  const [customBudgetNpr, setCustomBudgetNpr] = useState('')
  const [when, setWhen] = useState('')
  const [travelers, setTravelers] = useState('2')

  const handleSubmit = (e) => {
    e.preventDefault()
    const path = buildHomeSearchPath(activeTab, {
      location,
      category,
      budget,
      customBudgetNpr:
        budget === 'NPR 35,000+' && customBudgetNpr ? customBudgetNpr : undefined,
      when,
      travelers,
    })
    navigate(path)
  }

  return (
    <div className="gd-search">
      <div className="border-b border-line/80 bg-surface px-gd-3 pt-gd-2 sm:px-gd-4 sm:pt-gd-3">
        <div className="flex gap-1 overflow-x-auto pb-gd-2">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              data-active={activeTab === id}
              className="gd-search-tab shrink-0"
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
              {t(label, label)}
            </button>
          ))}
        </div>
      </div>

      <form className="p-gd-2 sm:p-gd-3" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-gd-2 rounded-gd-lg bg-surface p-1 sm:p-1.5 lg:flex-row lg:items-stretch lg:gap-0">
          <label className="gd-search-field flex-1 cursor-text">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.06em] text-muted">
              <MapPin className="h-2.5 w-2.5 text-brand" />
              {t('Location', 'Location')}
            </span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t(fieldHints[activeTab], fieldHints[activeTab])}
            />
          </label>

          <span className="hidden w-px self-center bg-line lg:block lg:h-8" />

          <label className="gd-search-field flex-1 cursor-pointer lg:max-w-[150px]">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.06em] text-muted">
              <Tags className="h-2.5 w-2.5 text-brand" />
              {t('Category', 'Category')}
            </span>
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="gd-select-ghost"
              placeholder={t('Any type', 'Any type')}
            >
              <option value="">{t('Any type', 'Any type')}</option>
              <option value="Nature">{t('Nature', 'Nature')}</option>
              <option value="Trekking">{t('Trekking', 'Trekking')}</option>
              <option value="Adventure">{t('Adventure', 'Adventure')}</option>
              <option value="Culture">{t('Culture', 'Culture')}</option>
              <option value="Wildlife">{t('Wildlife', 'Wildlife')}</option>
            </Select>
          </label>

          <span className="hidden w-px self-center bg-line lg:block lg:h-8" />

          <div className="gd-search-field flex-1 lg:max-w-[180px]">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.06em] text-muted">
              <Wallet className="h-2.5 w-2.5 text-brand" />
              {t('Budget', 'Budget')}
            </span>
            <Select
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="gd-select-ghost"
              placeholder={t('Any budget', 'Any budget')}
            >
              <option value="">{t('Any budget', 'Any budget')}</option>
              <option value="Under NPR 8,000">{t('Under NPR 8,000', 'Under NPR 8,000')}</option>
              <option value="NPR 8,000 – 15,000">{t('NPR 8,000 – 15,000', 'NPR 8,000 – 15,000')}</option>
              <option value="NPR 15,000 – 35,000">{t('NPR 15,000 – 35,000', 'NPR 15,000 – 35,000')}</option>
              <option value="NPR 35,000+">{t('NPR 35,000+', 'NPR 35,000+')}</option>
            </Select>
            {budget === 'NPR 35,000+' ? (
              <label className="mt-1 block">
                <span className="sr-only">{t('Max NPR (optional)', 'Custom max budget in NPR')}</span>
                <input
                  type="number"
                  min="35000"
                  step="1000"
                  value={customBudgetNpr}
                  onChange={(e) => setCustomBudgetNpr(e.target.value)}
                  placeholder={t('Max NPR (optional)', 'Max NPR (optional)')}
                  className="w-full border-0 bg-transparent text-[12px] outline-none"
                />
              </label>
            ) : null}
          </div>

          <span className="hidden w-px self-center bg-line lg:block lg:h-8" />

          <label className="gd-search-field flex-1 cursor-pointer lg:max-w-[140px]">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.06em] text-muted">
              <CalendarDays className="h-2.5 w-2.5 text-brand" />
              {t('When', 'When')}
            </span>
            <input
              type="date"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              aria-label="Travel date"
              min={new Date().toISOString().slice(0, 10)}
            />
          </label>

          <span className="hidden w-px self-center bg-line lg:block lg:h-8" />

          <div className="gd-search-field flex-1 lg:max-w-[200px]">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.06em] text-muted">
              <UserRound className="h-2.5 w-2.5 text-brand" />
              {t('Travelers', 'Travelers')}
            </span>
            <NumericPresetField
              ghost
              aria-label={t('Travelers', 'Travelers')}
              value={travelers}
              onChange={(e) => setTravelers(e.target.value)}
              presets={TRAVELER_PRESETS}
              min={1}
              max={30}
              unit="pax"
              chipClassName="gd-num-chip"
            />
          </div>

          <Button
            type="submit"
            className="h-11 w-full px-5 text-sm shadow-[0_6px_16px_rgba(76,175,80,0.3)] lg:h-auto lg:w-auto lg:min-w-[96px] lg:self-stretch"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={2.4} />
            {t('Search', 'Search')}
          </Button>
        </div>
      </form>
    </div>
  )
}
