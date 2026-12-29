import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Heart,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  User,
  ChevronDown,
  MapPin,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import logo from '../../assets/ghumdhimlogo.png'
import BrandWordmark from '../BrandWordmark'
import Container from '../ui/Container'
import Button from '../ui/Button'
import AvatarImage from '../ui/AvatarImage'
import ThemeToggle from '../ui/ThemeToggle'
import LanguageSwitcher from '../ui/LanguageSwitcher'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { useUserLocation } from '../../context/LocationContext'
import { useToast } from '../../context/ToastContext'
import { consoleLabelForRole, dashboardPathForRole } from '../../utils/roles'
import { canUseWishlist } from '../../utils/wishlist'


const links = [
  { to: '/', label: 'Home' },
  { to: '/destinations', label: 'Destinations' },
  { to: '/hotels', label: 'Hotels' },
  { to: '/guides', label: 'Guides' },
  { to: '/activities', label: 'Activities' },
  { to: '/packages', label: 'Packages' },
  { to: '/plan', label: 'Plan Trip' },
  { to: '/contact', label: 'Contact Us' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const { user, isAuthenticated, beginLogout } = useAuth()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const {
    active,
    loading: locationLoading,
    activeLocation,
    toggleOrEnable,
    error: locationError,
  } = useUserLocation()

  const toast = useToast()
  const accountRef = useRef(null)

  const isAdmin = user?.role === 'admin'
  const dashPath = dashboardPathForRole(user?.role)
  const consoleLabel = consoleLabelForRole(user?.role)
  const showWishlist = canUseWishlist(user?.role)
  const wishlistPath = '/tourist/wishlist'

  const handleLocationClick = async () => {
    const wasOff = !active
    try {
      await toggleOrEnable()
      if (wasOff) {
        toast.success('Location on — always allow saved in cookies')
      }
    } catch (err) {
      toast.error(err?.message || locationError || 'Could not get location')
    }
  }

  const handleLogout = () => {
    setOpen(false)
    setAccountOpen(false)
    beginLogout()
    navigate('/logging-out', { replace: true })
  }

  useEffect(() => {
    if (!accountOpen) return undefined

    const onPointerDown = (event) => {
      if (!accountRef.current?.contains(event.target)) {
        setAccountOpen(false)
      }
    }

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setAccountOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)

    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [accountOpen])

  return (
    <header className="sticky top-0 z-[100] border-b border-line/60 bg-panel/80 shadow-[0_1px_0_rgba(15,26,40,0.02),0_8px_24px_-16px_rgba(15,26,40,0.18)] backdrop-blur-xl backdrop-saturate-150">
      <Container wide className="gd-header flex items-center gap-gd-4">
        <Link
          to={isAdmin ? '/admin' : '/'}
          className="flex shrink-0 items-center gap-gd-3"
          onClick={() => setOpen(false)}
        >
          <img
            src={logo}
            alt=""
            className="h-9 w-9 rounded-full object-cover ring-1 ring-line/70"
          />
          <div className="flex items-center leading-none">
            <BrandWordmark size="sm" />
          </div>
        </Link>

        <nav className="hidden flex-1 items-center justify-center xl:flex">
          <div className="flex items-center gap-0.5 rounded-full border border-line/60 bg-surface/60 p-1 2xl:gap-1">
            {isAdmin ? (
              <NavLink
                to="/admin"
                className="gd-nav-link flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-[14px] font-semibold text-brand transition hover:bg-surface"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t('Admin Console')}
              </NavLink>
            ) : (
              <>
              {isAuthenticated ? (
                <NavLink
                  to={dashPath}
                  className="gd-nav-link flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-[14px] font-semibold text-brand transition hover:bg-surface"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  {t(consoleLabel)}
                </NavLink>
              ) : null}
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    [
                      'gd-nav-link whitespace-nowrap rounded-full px-2.5 py-2 text-[14px] transition-colors 2xl:px-3.5 2xl:text-[15px]',
                      isActive
                        ? 'bg-panel font-semibold text-brand shadow-[0_1px_2px_rgba(15,26,40,0.08)]'
                        : 'text-ink/75 hover:bg-surface hover:text-brand',
                    ].join(' ')
                  }
                >
                  {t(link.label)}
                </NavLink>
              ))}
              </>
            )}

          </div>
        </nav>

        <div className="ml-auto flex items-center gap-gd-2 xl:ml-0">
          <LanguageSwitcher compact className="hidden sm:inline-flex" />
          <ThemeToggle compact className="hidden sm:inline-flex" />
          {showWishlist ? (
            <Link
              to={isAuthenticated ? wishlistPath : '/login'}
              aria-label="Wishlist"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line/70 text-ink/70 transition hover:border-brand hover:bg-brand-soft/40 hover:text-brand"
            >
              <Heart className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </Link>
          ) : null}

          {isAuthenticated ? (
            <div ref={accountRef} className="relative hidden sm:flex sm:items-center sm:gap-2">
              {!isAdmin ? (
                <button
                  type="button"
                  onClick={handleLocationClick}
                  disabled={locationLoading}
                  aria-label={
                    active
                      ? `Current location: ${activeLocation || 'on'}`
                      : 'Enable location'
                  }
                  className={`group/loc relative inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                    active
                      ? 'border-brand/30 bg-brand-soft/40 text-brand hover:bg-brand-soft/70'
                      : 'border-red-200 bg-red-50 text-red-500 hover:bg-red-100'
                  } ${locationLoading ? 'opacity-70' : ''}`}
                >
                  <MapPin
                    className={`h-4 w-4 ${
                      active ? 'text-brand' : 'text-red-500'
                    } ${locationLoading ? 'animate-pulse' : ''}`}
                    strokeWidth={2}
                  />
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute left-1/2 top-full z-[80] mt-2 w-max max-w-[280px] -translate-x-1/2 rounded-lg bg-[#0f1a28] px-2.5 py-1.5 text-center text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition group-hover/loc:opacity-100"
                  >
                    {active && activeLocation
                      ? activeLocation
                      : locationLoading
                        ? 'Detecting location…'
                        : 'Location off — click to always allow'}
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                aria-label={user?.name || 'Account menu'}
                className={`flex items-center gap-2 rounded-full border border-line transition ${
                  user?.avatar?.trim()
                    ? 'p-0.5'
                    : 'py-1.5 pl-3 pr-2.5'
                } ${
                  accountOpen
                    ? 'border-brand bg-brand-soft/50'
                    : 'hover:border-brand hover:bg-brand-soft/40'
                }`}
                title="Account menu"
              >
                {user?.avatar?.trim() ? (
                  <AvatarImage
                    src={user.avatar}
                    name={user?.name}
                    alt={user?.name}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <>
                    <span className="gd-caption max-w-[120px] truncate font-semibold text-ink">
                      {user?.name || 'Account'}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-muted transition ${
                        accountOpen ? 'rotate-180 text-brand' : ''
                      }`}
                    />
                  </>
                )}
              </button>

              {accountOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+10px)] z-[70] min-w-[200px] rounded-gd-xl border border-line bg-panel p-2 shadow-gd-card"
                >
                  {activeLocation ? (
                    <div className="mb-1 border-b border-line px-3 py-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                        Active location
                      </p>
                      <p className="mt-0.5 text-[12px] font-medium leading-snug text-ink">
                        {activeLocation}
                      </p>
                    </div>
                  ) : null}
                  <Link
                    to={dashPath}
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2 rounded-gd-lg px-3 py-2.5 text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    {t(consoleLabel)}
                  </Link>
                  <Link
                    to="/profile"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2 rounded-gd-lg px-3 py-2.5 text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand"
                  >
                    <User className="h-4 w-4" />
                    {t('Profile & Settings')}
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-gd-lg px-3 py-2.5 text-left text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('Log out')}
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Button to="/login" variant="ghost" className="hidden sm:inline-flex">
                {t('Login')}
              </Button>
              <Button to="/signup" className="hidden sm:inline-flex">
                {t('Sign Up')}
              </Button>
            </>
          )}


          <button
            type="button"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition xl:hidden ${
              open
                ? 'border-brand bg-brand-soft/50 text-brand'
                : 'border-line/70 text-ink hover:border-brand hover:text-brand'
            }`}
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </Container>

      {open && (
        <div className="border-t border-line/60 bg-panel/95 py-gd-4 backdrop-blur-xl xl:hidden">
          <Container wide>
            <div className="mb-gd-3 flex items-center justify-between gap-2">
              <LanguageSwitcher compact className="flex-1" />
              <ThemeToggle className="flex-1 justify-center" />
            </div>
            <nav className="flex flex-col gap-gd-1">
              {isAdmin ? (
                <NavLink
                  to="/admin"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2 rounded-gd-lg px-gd-3 py-gd-3 gd-body-sm font-semibold text-brand hover:bg-surface"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  {t('Admin Console')}
                </NavLink>
              ) : (
                <>
                {isAuthenticated ? (
                  <NavLink
                    to={dashPath}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-gd-lg px-gd-3 py-gd-3 gd-body-sm font-semibold text-brand hover:bg-surface"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    {t(consoleLabel)}
                  </NavLink>
                ) : null}
                {links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === '/'}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      [
                        'rounded-gd-lg px-gd-3 py-gd-3 gd-body-sm font-semibold transition',
                        isActive
                          ? 'bg-brand-soft text-brand'
                          : 'text-ink hover:bg-surface',
                      ].join(' ')
                    }
                  >
                    {t(link.label)}
                  </NavLink>
                ))}
                </>
              )}
            </nav>
            <div className="mt-gd-3 flex flex-col gap-gd-2 sm:hidden">
              {isAuthenticated ? (
                <>
                  <Button
                    to={dashPath}
                    variant="outline"
                    className="w-full"
                    onClick={() => setOpen(false)}
                  >
                    {t(consoleLabel)}
                  </Button>
                  <Button
                    to="/profile"
                    variant="outline"
                    className="w-full"
                    onClick={() => setOpen(false)}
                  >
                    {t('Profile & Settings')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full"
                    onClick={handleLogout}
                  >
                    {t('Log out')}
                    {user?.name ? ` (${user.name.split(' ')[0]})` : ''}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    to="/login"
                    variant="ghost"
                    className="w-full"
                    onClick={() => setOpen(false)}
                  >
                    {t('Login')}
                  </Button>
                  <Button
                    to="/signup"
                    className="w-full"
                    onClick={() => setOpen(false)}
                  >
                    {t('Sign Up')}
                  </Button>
                </>
              )}
            </div>
          </Container>
        </div>
      )}

    </header>
  )
}
