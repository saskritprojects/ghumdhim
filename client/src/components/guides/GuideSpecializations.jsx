import {
  Mountain,
  Landmark,
  Zap,
  PawPrint,
  Building2,
  Camera,
  LayoutGrid,
} from 'lucide-react'
import Container from '../ui/Container'

const META = {
  Trekking: { icon: Mountain, accent: 'is-trek' },
  Cultural: { icon: Landmark, accent: 'is-cultural' },
  Adventure: { icon: Zap, accent: 'is-adventure' },
  Wildlife: { icon: PawPrint, accent: 'is-wildlife' },
  City: { icon: Building2, accent: 'is-city' },
  Photography: { icon: Camera, accent: 'is-photo' },
}

export default function GuideSpecializations({
  specializations = [],
  selected,
  onSelect,
}) {
  const allActive = !selected

  return (
    <section className="gd-guide-spec-section border-b border-line bg-gradient-to-b from-panel to-surface/40 py-gd-5 sm:py-gd-6">
      <Container wide>
        <div className="mb-gd-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="gd-caption font-bold uppercase tracking-[0.12em] text-brand">
              Find your expert
            </p>
            <h2 className="gd-h3 mt-0.5 text-ink">Browse by specialization</h2>
          </div>
          <p className="gd-caption text-muted">
            Tap a category to filter guides — tap again or choose All to reset
          </p>
        </div>

        <div className="-mx-1 flex gap-gd-2 overflow-x-auto px-1 pb-1 snap-x snap-mandatory">
          <button
            type="button"
            onClick={() => onSelect('')}
            className={`gd-guide-spec-card shrink-0 snap-start ${allActive ? 'is-active' : ''}`.trim()}
          >
            <span className="gd-guide-spec-icon bg-brand/10 text-brand">
              <LayoutGrid className="h-5 w-5" />
            </span>
            <span className="gd-guide-spec-label">All guides</span>
            <span className="gd-guide-spec-count">Every specialty</span>
          </button>

          {specializations.map((spec) => {
            const meta = META[spec.name] || META.Trekking
            const Icon = meta.icon
            const active = selected === spec.name
            return (
              <button
                key={spec.name}
                type="button"
                onClick={() => onSelect(active ? '' : spec.name)}
                className={`gd-guide-spec-card shrink-0 snap-start ${meta.accent} ${
                  active ? 'is-active' : ''
                }`.trim()}
              >
                <span className="gd-guide-spec-icon border border-line/80 bg-panel/90 text-inherit">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="gd-guide-spec-label">
                  {spec.name}
                </span>
                <span className="gd-guide-spec-count">
                  {spec.count} guide{spec.count === 1 ? '' : 's'}
                </span>
              </button>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
