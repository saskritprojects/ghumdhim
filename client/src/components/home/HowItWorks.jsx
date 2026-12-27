import { useEffect, useRef } from 'react'
import BrandWordmark from '../BrandWordmark'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import Button from '../ui/Button'
import { useLanguage } from '../../context/LanguageContext'
import howItWorksVideo from '../../assets/how it works.mp4'

export default function HowItWorks() {
  const { t } = useLanguage()
  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return undefined
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncPlayback = () => {
      if (reduceMotion.matches) {
        video.pause()
        video.removeAttribute('autoplay')
        return
      }
      video.muted = true
      const play = video.play()
      if (play?.catch) play.catch(() => {})
    }
    syncPlayback()
    reduceMotion.addEventListener('change', syncPlayback)
    return () => reduceMotion.removeEventListener('change', syncPlayback)
  }, [])

  return (
    <Section id="how-it-works" size="lg" className="bg-bg">
      <Reveal className="mx-auto max-w-2xl text-center">
        <p className="gd-caption font-semibold uppercase tracking-[0.14em] text-brand">
          {t('Simple travel planning', 'Simple travel planning')}
        </p>
        <h2 className="gd-h2 mt-gd-2 text-ink">
          {t('How it works with', 'How it works with')}{' '}
          <BrandWordmark size="lg" className="inline-block align-middle" />
        </h2>
        <p className="gd-body-sm mt-gd-3 text-muted">
          {t(
            'From preferences to bookings — plan your Nepal trip in four clear steps.',
            'From preferences to bookings — plan your Nepal trip in four clear steps.'
          )}
        </p>
      </Reveal>

      <Reveal delay={80} className="gd-how-video-wrap mt-gd-10">
        <video
          ref={videoRef}
          className="gd-how-video"
          src={howItWorksVideo}
          playsInline
          muted
          loop
          autoPlay
          disablePictureInPicture
          controlsList="nodownload nofullscreen noremoteplayback"
          preload="auto"
          aria-label={t('How it works with', 'How it works with')}
        />
      </Reveal>

      <Reveal delay={160} className="mt-gd-10 flex justify-center">
        <Button to="/plan" size="lg">
          {t('Start planning your trip', 'Start planning your trip')}
        </Button>
      </Reveal>
    </Section>
  )
}
