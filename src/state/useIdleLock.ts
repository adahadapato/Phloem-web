/**
 * Signs sellers, couriers, admins and staff out after a while without use (15 min staff, 60 min sellers: the API
 * sends the minutes as `lockAfterMinutes` with every sign-in). Buyers never get this. Same rule as the app's
 * SessionLock.
 *
 * "Use" = a click, tap, key or scroll in ANY Phloem tab: the last time is shared through localStorage (just a
 * timestamp, nothing secret), so working in one tab keeps the others open too.
 * Checked every 30 seconds and when the tab is shown again; then → Log in with ?reason=idle and the page to return to.
 */
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { tokens } from '../api/tokens'
import { useSession } from './SessionContext'

const LAST_ACTIVE_KEY = 'phloem.lastActive'
const CHECK_EVERY_MS = 30_000
const SHARE_EVERY_MS = 15_000

/** Reads the last use from any tab (0 when unknown). */
function sharedLastActive(): number {
  try {
    return Number(localStorage.getItem(LAST_ACTIVE_KEY)) || 0
  } catch {
    return 0
  }
}

/** Use once, inside the router (PageShell). */
export function useIdleLock(): void {
  const { status, logout } = useSession()
  const navigate = useNavigate()
  const location = useLocation()

  const lastActive = useRef(0)
  const here = useRef('/')
  useEffect(() => {
    here.current = location.pathname + location.search   // where to come back to after signing in again
  }, [location])

  useEffect(() => {
    const minutes = tokens.lockAfterMinutes
    if (status !== 'signedIn' || !tokens.isStrict || !minutes) return
    const limitMs = minutes * 60_000
    let lastShared = 0
    let locking = false

    const mark = () => {
      const now = Date.now()
      lastActive.current = now
      if (now - lastShared < SHARE_EVERY_MS) return
      lastShared = now
      try {
        localStorage.setItem(LAST_ACTIVE_KEY, String(now))
      } catch {
        // Storage blocked: this tab still counts its own use
      }
    }

    const check = () => {
      const last = Math.max(lastActive.current, sharedLastActive())
      if (locking || Date.now() - last < limitMs) return
      locking = true
      const returnTo = here.current
      void logout().then(() =>
        navigate(`/login?reason=idle&returnTo=${encodeURIComponent(returnTo)}`, { replace: true }))
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }

    mark()   // signing in or opening the page counts as use
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    events.forEach((name) => window.addEventListener(name, mark, { passive: true }))
    document.addEventListener('visibilitychange', onVisible)
    const timer = window.setInterval(check, CHECK_EVERY_MS)

    return () => {
      events.forEach((name) => window.removeEventListener(name, mark))
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(timer)
    }
  }, [status, logout, navigate])
}
