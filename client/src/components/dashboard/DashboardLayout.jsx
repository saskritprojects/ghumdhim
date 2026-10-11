import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { ExternalLink, LogOut, Menu, User, X } from 'lucide-react'
import logo from '../../assets/ghumdhimlogo.png'
import BrandWordmark from '../BrandWordmark'
import NotificationBell from './NotificationBell'
import AvatarImage from '../ui/AvatarImage'
import ThemeToggle from '../ui/ThemeToggle'
import LanguageSwitcher from '../ui/LanguageSwitcher'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { ROLE_LABELS } from '../../utils/roles'
import FloatingAiAssistant from '../FloatingAiAssistant'


export default function DashboardLayout({
  title,
  navLinks = [],
  headerMode = 'default',
}) {
  const { user, logout } = useAuth()
  const { t } = useLanguage()
  const toast = useToast()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef(null)
  const isAdminHeader = headerMode === 'admin'

  const handleLogout = () => {
    setAccountOpen(false)
    logout()
    toast.info('You have been logged out')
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

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'User'
  const roleLabel = ROLE_LABELS[user?.role] || 'Account'

  return (
    <div className={`flex min-h-screen bg-surface${isAdminHeader ? ' gd-adm-shell' : ''}`}>
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={[
          'gd-dash-sidebar-fixed fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-panel transition-transform lg:sticky lg:top-0 lg:h-screen lg:self-start lg:shrink-0 lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-line px-gd-4">
          <Link to={isAdminHeader ? '/admin' : '/'} className="flex items-center gap-2.5">
            <img src={logo} alt="" className="h-9 w-9 rounded-full object-cover" />
            <BrandWordmark size="sm" />
          </Link>
          <button
            type="button"
            className="rounded-gd-md p-1.5 text-muted lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-gd-3 py-gd-4">
          <p className="gd-caption mb-gd-2 px-gd-2 font-semibold uppercase tracking-wider text-muted">
            {t(title || 'Dashboard')}
          </p>
          <ul className="space-y-0.5">
            {navLinks.map((link) => {
              const Icon = link.icon
              return (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      [
                        'flex items-center gap-2.5 rounded-gd-lg px-gd-3 py-2.5 gd-body-sm font-semibold transition',
                        isActive
                          ? 'bg-brand-soft text-brand'
                          : 'text-ink/80 hover:bg-surface hover:text-brand',
                      ].join(' ')
                    }
                  >
                    {Icon ? <Icon className="h-4 w-4 shrink-0" /> : null}
                    <span className="flex-1">{t(link.label)}</span>
                    {link.badge > 0 ? (
                      <span className="rounded-full bg-brand px-1.5 text-[10px] font-bold text-white">
                        {link.badge > 9 ? '9+' : link.badge}
                      </span>
                    ) : null}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-gd-3 border-b border-line bg-panel px-gd-4 sm:px-gd-6">
          <div className="flex items-center gap-gd-3">
            <button
              type="button"
              className="rounded-gd-md p-2 text-ink lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {isAdminHeader ? (
              <div className="flex items-center gap-2.5">
                <AvatarImage
                  src={user?.avatar}
                  name={user?.name || 'Admin'}
                  className="h-9 w-9 rounded-full object-cover ring-1 ring-line"
                />
                <div>
                  <p className="gd-caption text-muted">{t('Signed in as', 'Signed in as')}</p>
                  <p className="gd-body-sm font-semibold text-ink">{t(roleLabel, roleLabel)}</p>
                </div>
              </div>
            ) : (
              <div>
                <p className="gd-caption text-muted">{t(roleLabel, roleLabel)}</p>
                <p className="gd-body-sm font-semibold text-ink truncate max-w-[180px] sm:max-w-none">
                  {firstName}
                </p>
              </div>
            )}
          </div>
          <div className="flex items-center gap-gd-2">
            <LanguageSwitcher compact />
            <ThemeToggle compact />
            <NotificationBell />
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                title={t('Account menu', 'Account menu')}
                className={`flex h-9 w-9 items-center justify-center rounded-full border p-0 transition ${
                  accountOpen
                    ? 'border-brand bg-brand-soft/50'
                    : 'border-line hover:border-brand'
                }`}
              >
                <AvatarImage
                  src={user?.avatar}
                  name={user?.name || 'User'}
                  className="h-9 w-9 rounded-full object-cover"
                />
              </button>

              {accountOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+10px)] z-[70] min-w-[200px] rounded-gd-xl border border-line bg-panel p-2 shadow-gd-card"
                >
                  <div className="mb-1 border-b border-line px-3 py-2">
                    <p className="text-[12px] font-semibold text-ink truncate">
                      {isAdminHeader ? t(roleLabel, roleLabel) : user?.name || 'User'}
                    </p>
                    <p className="text-[11px] text-muted">
                      {isAdminHeader
                        ? user?.email || t('Admin Console', 'Admin Console')
                        : t(roleLabel, roleLabel)}
                    </p>
                  </div>
                  <Link
                    to="/profile"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2 rounded-gd-lg px-3 py-2.5 text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand"
                  >
                    <User className="h-4 w-4" />
                    {t('Profile & Settings', 'Profile & Settings')}
                  </Link>
                  {isAdminHeader ? null : (
                    <Link
                      to="/"
                      role="menuitem"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2 rounded-gd-lg px-3 py-2.5 text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand"
                    >
                      <ExternalLink className="h-4 w-4" />
                      {t('Public site', 'Public site')}
                    </Link>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-gd-lg px-3 py-2.5 text-left text-[14px] font-medium text-ink transition hover:bg-surface hover:text-brand"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('Log out', 'Log out')}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 p-gd-4 sm:p-gd-6">
          <Outlet />
        </main>
      </div>

      {user?.role !== 'admin' && <FloatingAiAssistant />}
    </div>
  )
}
