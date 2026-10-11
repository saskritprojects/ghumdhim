import FloatingAiAssistant from '../components/FloatingAiAssistant'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import HeroSection from '../components/home/HeroSection'
import PopularDestinations from '../components/home/PopularDestinations'
import OffersForYou from '../components/home/OffersForYou'
import PopularHotels from '../components/home/PopularHotels'
import RecommendedGuides from '../components/home/RecommendedGuides'
import PopularActivities from '../components/home/PopularActivities'
import FeaturedPackages from '../components/home/FeaturedPackages'
import HowItWorks from '../components/home/HowItWorks'
import WhyChooseUs from '../components/home/WhyChooseUs'
import AboutPreview from '../components/home/AboutPreview'
import ContactSection from '../components/home/ContactSection'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <FloatingAiAssistant />
      <main>
        <HeroSection />
        <OffersForYou />
        <PopularDestinations />
        <PopularHotels />
        <RecommendedGuides />
        <PopularActivities />
        <FeaturedPackages />
        <HowItWorks />
        <WhyChooseUs />
        <AboutPreview />
        <ContactSection />
      </main>
      <Footer />
    </div>
  )
}
