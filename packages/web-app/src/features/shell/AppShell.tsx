import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Outlet, useLocation, useNavigate } from '@tanstack/react-router'
import { type MouseEvent, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

import type { MeResponse } from '@projo/shared/api/auth'

import { api, request } from '../../shared/api/client.ts'
import { InstallAppDialog } from '../../shared/app-install/InstallAppDialog.tsx'
import { promptInstall } from '../../shared/app-install/install-prompt.ts'
import { useAppInstall } from '../../shared/app-install/use-app-install.ts'
import {
  canAdminister,
  canManageAccount,
  isDemoAccount,
  pickActiveProfile,
} from '../../shared/session/active-profile.ts'
import { sessionQuery, signedOut } from '../../shared/session/session.ts'
import { reducedMotion } from '@projo/design/media'
import { FilmIcon, LogoutIcon, SettingsIcon, TvIcon } from '../../shared/ui/icons.tsx'
import {
  AddToHomeIcon,
  BookmarkIcon,
  DevicesIcon,
  HomeIcon,
  LiveTvIcon,
  SearchIcon,
  SlidersIcon,
  SwitchProfileIcon,
} from '../../shared/ui/media-icons.tsx'
import { unreadNotificationsQuery } from '../admin/operations/unread.ts'
import { SearchOverlay } from '../search/SearchOverlay.tsx'
import { tvChannelsQuery } from '../tv/queries.ts'
import { Avatar } from './Avatar.tsx'
import { KeptTabs } from './KeptTabs.tsx'
import { Logo } from './Logo.tsx'
import './shell.css'
import { usePillMerge } from './use-pill-merge.ts'

const closePopover = (event: MouseEvent<HTMLElement>) => {
  event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
}

export const useLogout = () => {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: () => request(() => api.auth.logout.$post()),
    onSettled: async () => {
      signedOut(queryClient)
      await navigate({ to: '/login', replace: true })
    },
  })
}

const AdminBadge = () => {
  const { t } = useTranslation()
  const count = useQuery(unreadNotificationsQuery)
  if (count.data === undefined || count.data === 0) return undefined
  return (
    <span
      className="menu__count"
      aria-label={t('admin.notificationCenter.unread', { count: count.data })}
    >
      {count.data}
    </span>
  )
}

const AccountMenu = ({ me }: { me: MeResponse }) => {
  const { t } = useTranslation()
  const logout = useLogout()
  const profile = pickActiveProfile(me)
  const name = profile?.name ?? me.account.username
  const install = useAppInstall()
  const [installSteps, setInstallSteps] = useState(false)
  // The demo account is read-only (§30.5): account and profile settings are hidden.
  const demo = isDemoAccount(me)
  return (
    <>
      <button
        type="button"
        className="account-button"
        popoverTarget="account-menu"
        aria-label={t('shell.accountMenu', { name })}
      >
        <Avatar name={name} color={profile?.avatarColor ?? 'slate'} />
      </button>
      <div id="account-menu" className="menu" popover="auto">
        <div className="menu__header">
          <Avatar name={name} color={profile?.avatarColor ?? 'slate'} size="large" />
          <div className="menu__who">
            <span className="menu__name">{name}</span>
            <span className="menu__role">{me.account.username}</span>
          </div>
        </div>
        <Link to="/profiles" className="menu__item" onClick={closePopover}>
          <SwitchProfileIcon />
          {t('shell.switchProfile')}
        </Link>
        {demo ? undefined : (
          <Link to="/settings/profile" className="menu__item" onClick={closePopover}>
            <SlidersIcon />
            {t('shell.profileSettings')}
          </Link>
        )}
        {!demo && canManageAccount(me) ? (
          <Link to="/settings/account" className="menu__item" onClick={closePopover}>
            <DevicesIcon />
            {t('shell.account')}
          </Link>
        ) : undefined}
        {canAdminister(me) ? (
          <Link to="/admin" className="menu__item" onClick={closePopover}>
            <SettingsIcon />
            {t('shell.admin')}
            <AdminBadge />
          </Link>
        ) : undefined}
        {install === undefined ? undefined : (
          <button
            type="button"
            className="menu__item"
            onClick={(event) => {
              closePopover(event)
              if (install === 'prompt') void promptInstall()
              else setInstallSteps(true)
            }}
          >
            <AddToHomeIcon />
            {t('shell.installApp')}
          </button>
        )}
        <span className="menu__separator" aria-hidden="true" />
        <button
          type="button"
          className="menu__item"
          disabled={logout.isPending}
          onClick={(event) => {
            closePopover(event)
            logout.mutate()
          }}
        >
          <LogoutIcon />
          {t('shell.logout')}
        </button>
      </div>
      <InstallAppDialog open={installSteps} onClose={() => setInstallSteps(false)} />
    </>
  )
}

const subscribeScroll = (notify: () => void) => {
  window.addEventListener('scroll', notify, { passive: true })
  return () => window.removeEventListener('scroll', notify)
}

const useScrolled = () =>
  useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > 8,
    () => false,
  )

const useBackToTop = () => {
  const pathname = useLocation({ select: (location) => location.pathname })
  return (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (pathname !== to) return
    event.preventDefault()
    const smooth = !window.matchMedia(reducedMotion).matches
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' })
  }
}

const isTyping = (target: unknown) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

export const AppShell = ({ me: initial }: { me: MeResponse }) => {
  const { t } = useTranslation()
  const session = useQuery(sessionQuery)
  const me = session.data?.status === 'signed_in' ? session.data.me : initial
  const scrolled = useScrolled()
  const headerRef = usePillMerge(scrolled)
  const [searching, setSearching] = useState(false)
  const backToTop = useBackToTop()
  // "TV" while the profile sees at least one channel (§29.6).
  const hasChannels = (useQuery(tvChannelsQuery).data?.items.length ?? 0) > 0

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target)) return
      event.preventDefault()
      setSearching(true)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="shell">
      <a className="skip-link" href="#main" data-nav-skip>
        {t('shell.skipToContent')}
      </a>
      <header
        className="shell__header"
        data-scrolled={scrolled}
        data-window-drag
        data-nav-row
        data-nav-sticky
        ref={headerRef}
      >
        <span className="pill-merge__glass" aria-hidden="true" />
        <svg className="pill-merge__paint" aria-hidden="true">
          <defs>
            <path id="pill-merge-shape" />
            <filter id="pill-merge-shadow" x="-20%" y="-150%" width="140%" height="400%">
              <feGaussianBlur stdDeviation="14" />
            </filter>
            <filter id="pill-merge-edge">
              <feMorphology in="SourceGraphic" operator="erode" radius="1" result="inner" />
              <feComposite in="SourceGraphic" in2="inner" operator="out" />
            </filter>
            <filter id="pill-merge-highlight">
              <feOffset in="SourceGraphic" dy="1" result="lowered" />
              <feComposite in="SourceGraphic" in2="lowered" operator="out" />
            </filter>
            <filter id="pill-merge-blur-logo" x="-20%" width="140%">
              <feGaussianBlur stdDeviation="0 0" />
            </filter>
            <filter id="pill-merge-blur-actions" x="-20%" width="140%">
              <feGaussianBlur stdDeviation="0 0" />
            </filter>
            <mask
              id="pill-merge-outside"
              maskUnits="userSpaceOnUse"
              x="-50%"
              y="-100%"
              width="200%"
              height="300%"
            >
              <rect x="-50%" y="-100%" width="200%" height="300%" fill="#fff" />
              <use href="#pill-merge-shape" fill="#000" />
            </mask>
          </defs>
          <g mask="url(#pill-merge-outside)">
            <use href="#pill-merge-shape" y="8" className="pill-merge__shadow" />
          </g>
          <use href="#pill-merge-shape" className="pill-merge__tint" />
          <use href="#pill-merge-shape" className="pill-merge__edge" />
          <use href="#pill-merge-shape" className="pill-merge__highlight" />
        </svg>
        <Link to="/" className="shell__logo" aria-label={t('shell.home')} data-window-no-drag>
          <Logo />
        </Link>
        <nav className="pill-nav" aria-label={t('shell.mainNavigation')} data-window-no-drag>
          <div className="pill-nav__tabs">
            <Link
              to="/"
              className="pill-nav__link"
              activeOptions={{ exact: true }}
              activeProps={{ 'aria-current': 'page' }}
              onClick={backToTop('/')}
            >
              <span className="pill-nav__icon" aria-hidden="true">
                <HomeIcon />
              </span>
              {t('nav.home')}
            </Link>
            <Link
              to="/series"
              className="pill-nav__link"
              activeProps={{ 'aria-current': 'page' }}
              onClick={backToTop('/series')}
            >
              <span className="pill-nav__icon" aria-hidden="true">
                <TvIcon size={22} />
              </span>
              {t('nav.series')}
            </Link>
            <Link
              to="/movies"
              className="pill-nav__link"
              activeProps={{ 'aria-current': 'page' }}
              onClick={backToTop('/movies')}
            >
              <span className="pill-nav__icon" aria-hidden="true">
                <FilmIcon size={22} />
              </span>
              {t('nav.movies')}
            </Link>
            {hasChannels ? (
              <Link
                to="/tv"
                className="pill-nav__link"
                activeProps={{ 'aria-current': 'page' }}
                onClick={backToTop('/tv')}
              >
                <span className="pill-nav__icon" aria-hidden="true">
                  <LiveTvIcon />
                </span>
                {t('nav.tv')}
              </Link>
            ) : undefined}
            <Link
              to="/watchlist"
              className="pill-nav__link"
              activeProps={{ 'aria-current': 'page' }}
              onClick={backToTop('/watchlist')}
            >
              <span className="pill-nav__icon" aria-hidden="true">
                <BookmarkIcon />
              </span>
              {t('nav.watchlist')}
            </Link>
          </div>
          <button
            type="button"
            className="pill-nav__link pill-nav__search"
            aria-expanded={searching}
            onClick={() => setSearching(true)}
          >
            <span className="pill-nav__icon" aria-hidden="true">
              <SearchIcon size={22} />
            </span>
            <span className="pill-nav__label">{t('nav.search')}</span>
          </button>
        </nav>
        <div className="shell__actions" data-window-no-drag>
          <button
            type="button"
            className="shell__icon-button shell__search"
            aria-label={t('shell.search')}
            aria-keyshortcuts="/"
            aria-expanded={searching}
            onClick={() => setSearching(true)}
          >
            <SearchIcon />
          </button>
          <AccountMenu me={me} />
        </div>
      </header>
      <main id="main" className="shell__main" tabIndex={-1}>
        <KeptTabs />
        {/* A page still loading its chunk leaves the header in place, never the whole app blank. */}
        <Suspense fallback={undefined}>
          <Outlet />
        </Suspense>
      </main>
      <SearchOverlay open={searching} onClose={() => setSearching(false)} />
    </div>
  )
}
