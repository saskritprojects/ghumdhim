import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import LoggingOutPage from './pages/LoggingOutPage'
import SignupPage from './pages/SignupPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import VerifyEmailPage from './pages/VerifyEmailPage'
import DestinationsPage from './pages/DestinationsPage'
import DestinationDetailPage from './pages/DestinationDetailPage'
import HotelsPage from './pages/HotelsPage'
import HotelDetailPage from './pages/HotelDetailPage'
import ActivitiesPage from './pages/ActivitiesPage'
import ActivityDetailPage from './pages/ActivityDetailPage'
import PackagesPage from './pages/PackagesPage'
import PackageDetailPage from './pages/PackageDetailPage'
import GuidesPage from './pages/GuidesPage'
import GuideDetailPage from './pages/GuideDetailPage'
import ProfilePage from './pages/ProfilePage'
import PlanTripPage from './pages/PlanTripPage'
import ContactPage from './pages/ContactPage'
import TicketsPage from './pages/TicketsPage'
import AnnouncementsPage from './pages/AnnouncementsPage'
import TicketDetailPage from './pages/TicketDetailPage'
import { PrivacyPage, TermsPage } from './pages/LegalPages'
import UnauthorizedPage from './pages/UnauthorizedPage'
import ProtectedRoute from './components/auth/ProtectedRoute'
import GuestOnlyRoute from './components/auth/GuestOnlyRoute'
import NonAdminRoute from './components/auth/NonAdminRoute'
import SessionRedirect from './components/auth/SessionRedirect'

import TouristLayout from './pages/tourist/TouristLayout'
import TouristDashboard from './pages/tourist/TouristDashboard'
import TouristAnalyticsPage from './pages/tourist/TouristAnalyticsPage'
import MyTripsPage from './pages/tourist/MyTripsPage'
import TripDetailPage from './pages/tourist/TripDetailPage'
import MyBookingsPage from './pages/tourist/MyBookingsPage'
import TouristPaymentsPage from './pages/tourist/TouristPaymentsPage'
import BookingInvoicePage from './pages/tourist/BookingInvoicePage'
import BookingPaymentPage from './pages/tourist/BookingPaymentPage'
import WishlistPage from './pages/tourist/WishlistPage'
import TouristChatPage from './pages/tourist/TouristChatPage'
import AiAssistantPage from './pages/tourist/AiAssistantPage'
import SupportPage from './pages/tourist/SupportPage'
import SupportTicketPage from './pages/SupportTicketPage'
import CalendarPage from './pages/tourist/CalendarPage'
import CustomPackagePage from './pages/tourist/CustomPackagePage'
import TouristReportsPage from './pages/tourist/TouristReportsPage'

import HotelLayout from './pages/hotel/HotelLayout'
import HotelDashboard from './pages/hotel/HotelDashboard'
import HotelBookingsPage from './pages/hotel/HotelBookingsPage'
import HotelRoomsPage from './pages/hotel/HotelRoomsPage'
import HotelOffersPage from './pages/hotel/HotelOffersPage'
import HotelProfilePage from './pages/hotel/HotelProfilePage'
import HotelChatPage from './pages/hotel/HotelChatPage'
import HotelAnalyticsPage from './pages/hotel/HotelAnalyticsPage'

import GuideLayout from './pages/guide/GuideLayout'
import GuideDashboard from './pages/guide/GuideDashboard'
import GuideBookingsPage from './pages/guide/GuideBookingsPage'
import GuideAvailabilityPage from './pages/guide/GuideAvailabilityPage'
import GuidePolicyPage from './pages/guide/GuidePolicyPage'
import GuideChatPage from './pages/guide/GuideChatPage'
import GuideAnalyticsPage from './pages/guide/GuideAnalyticsPage'

import ProviderLayout from './pages/provider/ProviderLayout'
import ProviderDashboard from './pages/provider/ProviderDashboard'
import ProviderAnalyticsPage from './pages/provider/ProviderAnalyticsPage'
import ProviderActivitiesPage from './pages/provider/ProviderActivitiesPage'
import ProviderPackagesPage from './pages/provider/ProviderPackagesPage'
import ProviderBookingsPage from './pages/provider/ProviderBookingsPage'
import ProviderPolicyPage from './pages/provider/ProviderPolicyPage'

import AdminLayout from './pages/admin/AdminLayout'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminUsersPage from './pages/admin/AdminUsersPage'
import AdminVerificationsPage from './pages/admin/AdminVerificationsPage'
import AdminListingsPage from './pages/admin/AdminListingsPage'
import AdminHotelOffersPage from './pages/admin/AdminHotelOffersPage'
import AdminBookingsPage from './pages/admin/AdminBookingsPage'
import AdminDestinationsPage from './pages/admin/AdminDestinationsPage'
import AdminSupportPage from './pages/admin/AdminSupportPage'
import AdminContactsPage from './pages/admin/AdminContactsPage'
import AdminAnnouncementsPage from './pages/admin/AdminAnnouncementsPage'
import AdminReportsPage from './pages/admin/AdminReportsPage'
import AdminReviewsPage from './pages/admin/AdminReviewsPage'
import AdminPaymentsPage from './pages/admin/AdminPaymentsPage'
import AdminHomeContentPage from './pages/admin/AdminHomeContentPage'
import ProviderChatPage from './pages/provider/ProviderChatPage'
import TravellerProfilePage from './pages/TravellerProfilePage'
import KycVerifyPage from './pages/KycVerifyPage'
import NotificationsPage from './pages/NotificationsPage'
import PaymentResultPage from './pages/PaymentResultPage'
import ErrorPage from './pages/ErrorPage'
import { useAuth } from './context/AuthContext'
import { dashboardPathForRole } from './utils/roles'

function LocationErrorBoundary({ children }) {
  const location = useLocation()
  return <ErrorBoundary key={location.pathname}>{children}</ErrorBoundary>
}

function AnnouncementsRedirect() {
  const { user } = useAuth()
  const { id } = useParams()
  if (user?.role === 'admin') {
    return <Navigate to="/admin/announcements" replace />
  }
  const base = `${dashboardPathForRole(user?.role)}/announcements`
  return <Navigate to={id ? `${base}/${id}` : base} replace />
}

export default function App() {
  return (
    <LocationErrorBoundary>
      <SessionRedirect />
      <Routes>
      <Route
        path="/"
        element={
          <NonAdminRoute>
            <HomePage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/destinations"
        element={
          <NonAdminRoute>
            <DestinationsPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/destinations/:slug"
        element={
          <NonAdminRoute>
            <DestinationDetailPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/hotels"
        element={
          <NonAdminRoute>
            <HotelsPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/hotels/:slug"
        element={
          <NonAdminRoute>
            <HotelDetailPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/activities"
        element={
          <NonAdminRoute>
            <ActivitiesPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/activities/:slug"
        element={
          <NonAdminRoute>
            <ActivityDetailPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/packages"
        element={
          <NonAdminRoute>
            <PackagesPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/packages/:slug"
        element={
          <NonAdminRoute>
            <PackageDetailPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/guides"
        element={
          <NonAdminRoute>
            <GuidesPage />
          </NonAdminRoute>
        }
      />
      <Route
        path="/guides/:slug"
        element={
          <NonAdminRoute>
            <GuideDetailPage />
          </NonAdminRoute>
        }
      />
      <Route path="/profile" element={<ProfilePage />} />
      <Route
        path="/announcements"
        element={
          <ProtectedRoute>
            <AnnouncementsRedirect />
          </ProtectedRoute>
        }
      />
      <Route
        path="/announcements/:id"
        element={
          <ProtectedRoute>
            <AnnouncementsRedirect />
          </ProtectedRoute>
        }
      />
      <Route
        path="/travellers/:id"
        element={
          <ProtectedRoute>
            <NonAdminRoute>
              <TravellerProfilePage />
            </NonAdminRoute>
          </ProtectedRoute>
        }
      />
      <Route path="/payments/result" element={<PaymentResultPage />} />
      <Route
        path="/plan"
        element={
          <NonAdminRoute>
            <PlanTripPage />
          </NonAdminRoute>
        }
      />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/tickets" element={<TicketsPage />} />
      <Route path="/tickets/:ticketNumber" element={<TicketDetailPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/about" element={<Navigate to="/contact#about" replace />} />
      <Route path="/logging-out" element={<LoggingOutPage />} />
      <Route
        path="/login"
        element={
          <GuestOnlyRoute>
            <LoginPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <GuestOnlyRoute>
            <SignupPage />
          </GuestOnlyRoute>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route
        path="/tourist"
        element={
          <ProtectedRoute roles={['tourist']}>
            <TouristLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<TouristDashboard />} />
        <Route path="analytics" element={<TouristAnalyticsPage />} />
        <Route path="trips" element={<MyTripsPage />} />
        <Route path="trips/:id" element={<TripDetailPage />} />
        <Route path="package" element={<CustomPackagePage />} />
        <Route path="bookings" element={<MyBookingsPage />} />
        <Route path="payments" element={<TouristPaymentsPage />} />
        <Route path="bookings/:id/payment" element={<BookingPaymentPage />} />
        <Route path="bookings/:id/invoice" element={<BookingInvoicePage />} />
        <Route path="wishlist" element={<WishlistPage />} />
        <Route path="chat" element={<TouristChatPage />} />
        <Route path="ai" element={<AiAssistantPage />} />
        <Route path="reports" element={<TouristReportsPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="support/:id" element={<SupportTicketPage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="announcements/:id" element={<AnnouncementsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route
        path="/hotel"
        element={
          <ProtectedRoute roles={['hotel']}>
            <HotelLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HotelDashboard />} />
        <Route path="bookings" element={<HotelBookingsPage />} />
        <Route path="rooms" element={<HotelRoomsPage />} />
        <Route path="offers" element={<HotelOffersPage />} />
        <Route path="profile" element={<HotelProfilePage />} />
        <Route path="kyc" element={<KycVerifyPage />} />
        <Route path="policy" element={<Navigate to="/hotel/profile" replace />} />
        <Route path="chat" element={<HotelChatPage />} />
        <Route path="analytics" element={<HotelAnalyticsPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="announcements/:id" element={<AnnouncementsPage />} />
        <Route path="ai" element={<AiAssistantPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="support/:id" element={<SupportTicketPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route
        path="/guide"
        element={
          <ProtectedRoute roles={['guide']}>
            <GuideLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<GuideDashboard />} />
        <Route path="bookings" element={<GuideBookingsPage />} />
        <Route path="availability" element={<GuideAvailabilityPage />} />
        <Route path="profile" element={<Navigate to="/profile" replace />} />
        <Route path="kyc" element={<KycVerifyPage />} />
        <Route path="policy" element={<GuidePolicyPage />} />
        <Route path="chat" element={<GuideChatPage />} />
        <Route path="analytics" element={<GuideAnalyticsPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="announcements/:id" element={<AnnouncementsPage />} />
        <Route path="ai" element={<AiAssistantPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="support/:id" element={<SupportTicketPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route
        path="/provider"
        element={
          <ProtectedRoute roles={['activity']}>
            <ProviderLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<ProviderDashboard />} />
        <Route path="analytics" element={<ProviderAnalyticsPage />} />
        <Route path="activities" element={<ProviderActivitiesPage />} />
        <Route path="packages" element={<ProviderPackagesPage />} />
        <Route path="bookings" element={<ProviderBookingsPage />} />
        <Route path="kyc" element={<KycVerifyPage />} />
        <Route path="chat" element={<ProviderChatPage />} />
        <Route path="policy" element={<ProviderPolicyPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="announcements/:id" element={<AnnouncementsPage />} />
        <Route path="ai" element={<AiAssistantPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="support/:id" element={<SupportTicketPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['admin']}>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="verifications" element={<AdminVerificationsPage />} />
        <Route path="listings" element={<AdminListingsPage />} />
        <Route path="hotel-offers" element={<AdminHotelOffersPage />} />
        <Route path="bookings" element={<AdminBookingsPage />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route path="home-content" element={<AdminHomeContentPage />} />
        <Route path="destinations" element={<AdminDestinationsPage />} />
        <Route path="support" element={<AdminSupportPage />} />
        <Route path="contacts" element={<AdminContactsPage />} />
        <Route path="announcements" element={<AdminAnnouncementsPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="reviews" element={<AdminReviewsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      <Route
        path="*"
        element={<ErrorPage title="Page not found" />}
      />
    </Routes>
    </LocationErrorBoundary>
  )
}
