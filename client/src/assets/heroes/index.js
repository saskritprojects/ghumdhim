/** High-quality Unsplash heroes — unique image per page/section */
const unsplash = (photoId, width = 1920) =>
  `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=${width}&q=85`

/** Home landing — Sarangkot sunrise over Pokhara & Annapurna */
export const heroHome = unsplash('photo-1501785888041-af3ef285b470')

/** Home hero carousel — five unique Nepal scenes */
export const heroHomeSlides = [
  {
    src: unsplash('photo-1585409677983-0f6c41ca9c3b'),
    alt: 'Snow peaks of the Himalaya on a clear day',
  },
  {
    src: unsplash('photo-1605649487212-47bdab064df7'),
    alt: 'Kathmandu heritage and stupa at sunset',
  },
  {
    src: unsplash('photo-1501785888041-af3ef285b470'),
    alt: 'Sunrise over Pokhara with Annapurna range',
  },
  {
    src: unsplash('photo-1551632811-561732d1e306'),
    alt: 'Trekkers on a Himalayan trail in Nepal',
  },
  {
    src: unsplash('photo-1607893580205-1893eb8d52a4'),
    alt: 'Bhaktapur Durbar Square heritage temple, Nepal',
  },
]

/** Destinations — Kathmandu heritage & stupa */
export const heroDestinations = unsplash('photo-1605649487212-47bdab064df7')

/** Hotels — luxury resort pool & stay */
export const heroHotels = unsplash('photo-1566073771259-6a8506099945')

/** Guides — trekkers on a Himalayan trail */
export const heroGuides = unsplash('photo-1551632811-561732d1e306')

/** Activities — paragliding over Phewa Lake */
export const heroActivities = unsplash('photo-1476514525535-07fb3b4ae5f1')

/** Packages — Everest / high Himalaya trek */
export const heroPackages = unsplash('photo-1585409677983-0f6c41ca9c3b')

/** Plan trip — dramatic snow peaks */
export const heroPlan = unsplash('photo-1464822759023-fed622ff2c3b')

/** Contact — alpine lake & mountain vista */
export const heroContact = unsplash('photo-1506905925346-21bda4d32df4')

/** About preview (home) — Bhaktapur heritage temple */
export const heroAbout = unsplash('photo-1607893580205-1893eb8d52a4', 1400)

/** Contact about block — Boudhanath / valley */
export const heroAboutContact = unsplash('photo-1548013146-72479768bada', 1400)

/** Fallback if any hero fails to load */
export const heroFallback = unsplash('photo-1605649487212-47bdab064df7')

/** Role dashboard welcome header — local Himalaya masthead */
export { default as heroDashboard } from '../dashboardimg.png'
