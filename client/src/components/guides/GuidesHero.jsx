import {
  Search,
  BadgeCheck,
  Shield,
  Languages,
  Star,
} from 'lucide-react'
import { heroGuides } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'
import Container from '../ui/Container'
import Button from '../ui/Button'

const heroFeatures = [
  {
    icon: BadgeCheck,
    title: 'Verified & Experienced',
    text: 'All guides are verified and highly experienced.',
  },
  {
    icon: Shield,
    title: 'Safe & Trustworthy',
    text: 'Your safety and satisfaction is our priority.',
  },
  {
    icon: Languages,
    title: 'Multi-language Support',
    text: 'Guides available in multiple languages.',
  },
  {
    icon: Star,
    title: 'Top Rated Service',
    text: 'Highly rated by travelers like you.',
  },
]

export default function GuidesHero({ query, onChange, onSearch }) {
  return (
    <section className="relative overflow-hidden">
      <div className="relative min-h-[360px] sm:min-h-[400px]">
        <HeroImage
          src={heroGuides}
          alt="Travel guides in Nepal"
          className="absolute inset-0 h-full w-full object-cover object-[center_35%]"
        />
        <div className="absolute inset-0 bg-[#0f1a28]/55" />

        <Container
          wide
          className="relative grid min-h-[360px] gap-gd-8 py-gd-12 sm:min-h-[400px] sm:py-gd-14 lg:grid-cols-[1.2fr_0.8fr] lg:items-center"
        >
          <div>
            <p className="gd-caption font-bold uppercase tracking-[0.14em] text-brand">
              Local experts, authentic experiences
            </p>
            <h1 className="gd-h1 mt-gd-2 max-w-xl text-white">
              Meet Our Travel Guides
            </h1>
            <p className="gd-body-sm mt-gd-3 max-w-lg text-white/85">
              Connect with verified local guides who know Nepal’s trails,
              culture, and hidden stories — so every journey feels personal.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                onSearch()
              }}
              className="mt-gd-6 flex flex-col gap-gd-2 sm:flex-row sm:items-stretch"
            >
              <label className="flex min-h-12 flex-1 items-center gap-2 rounded-gd-lg border border-white/70 bg-white px-3 shadow-gd-search">
                <Search className="h-4 w-4 shrink-0 text-brand" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => onChange(e.target.value)}
                  placeholder="Search guides by name, language or specialization..."
                  className="w-full border-0 bg-transparent text-[13px] outline-none"
                />
              </label>
              <Button type="submit" className="h-12 shrink-0 px-5">
                Search Guides
              </Button>
            </form>
          </div>

          <div className="hidden space-y-gd-4 lg:block">
            {heroFeatures.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex items-start gap-gd-3 text-white">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/10">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="gd-body-sm font-bold">{title}</p>
                  <p className="gd-caption text-white/75">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </div>
    </section>
  )
}
