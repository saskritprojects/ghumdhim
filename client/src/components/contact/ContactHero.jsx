import { heroContact } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'
import Container from '../ui/Container'

export default function ContactHero() {
  return (
    <section className="relative overflow-hidden">
      <div className="relative min-h-[280px] sm:min-h-[320px]">
        <HeroImage
          src={heroContact}
          alt="Contact GhumDhim"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[#0f1a28]/55" />

        <Container
          wide
          className="relative flex min-h-[280px] flex-col justify-center py-gd-12 sm:min-h-[320px] sm:py-gd-14"
        >
          <h1 className="gd-h1 max-w-xl text-white">We’re Here to Help!</h1>
          <p className="gd-body-sm mt-gd-3 max-w-xl text-white/85">
            Have a question, feedback, or need travel assistance? Our team is
            always happy to help you plan your perfect trip.
          </p>

          <div className="mt-gd-6 flex items-center gap-gd-3">
            <div className="flex -space-x-2">
              {[
                'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=80&q=80',
                'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80',
                'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=80&q=80',
              ].map((src) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  className="h-9 w-9 rounded-full border-2 border-white object-cover"
                />
              ))}
            </div>
            <p className="gd-caption max-w-xs text-white/90">
              Happy to support you! Our travel experts and live assistant are online.
            </p>
          </div>

          <div className="mt-gd-6 flex flex-wrap gap-2.5">
            <a
              href="#contact-tickets"
              className="inline-flex items-center gap-1.5 rounded-gd-lg bg-emerald-700 px-3.5 py-2 text-[13px] font-bold text-white transition hover:bg-emerald-800"
            >
              Live Chat Support
            </a>
            <a
              href="/tickets"
              className="inline-flex items-center gap-1.5 rounded-gd-lg border border-white/30 bg-white/10 px-3.5 py-2 text-[13px] font-bold text-white transition hover:bg-white/20"
            >
              Support Tickets Desk
            </a>
          </div>
        </Container>
      </div>
    </section>
  )
}
