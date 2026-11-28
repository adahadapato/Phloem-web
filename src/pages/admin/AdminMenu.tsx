import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useSession } from '../../state/SessionContext'
import styles from './Admin.module.css'
import { ADMIN_GROUPS, type AdminGroupKey, type AdminMenuItem, isMenuItemOpen, menuTarget } from './adminAccess'

const STORAGE_KEY = 'phloem.adminMenu.open'

/** The sections the person opened last time (browser storage can be missing or blocked: then none). */
function loadOpen(): AdminGroupKey[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown
    return Array.isArray(saved) ? saved.filter((k): k is AdminGroupKey => typeof k === 'string') : []
  } catch {
    return []
  }
}

function saveOpen(keys: AdminGroupKey[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(keys)) } catch { /* fine: it just won't be remembered */ }
}

/**
 * The admin menu, in sections (Marketplace, Orders & deliveries, People, Website & AI, Checks & records) that open and
 * close. The section of the page you're on is always open; the others stay as you left them (remembered in this
 * browser). A closed section shows how many things wait inside it. Only the pages your permissions allow are listed;
 * a section with none is hidden. On phones the menu is one row of chips, without sections.
 */
export function AdminMenu({ menu, counts }: { menu: AdminMenuItem[]; counts: Record<string, number> }) {
  const { hasPermission } = useSession()
  const { pathname } = useLocation()
  const [open, setOpen] = useState<AdminGroupKey[]>(loadOpen)

  const link = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.navLink} ${styles.navOn}` : styles.navLink)
  const item = (m: AdminMenuItem) => (
    <NavLink key={m.to} to={menuTarget(m, hasPermission)} end={m.end} className={link}>
      <span aria-hidden="true">{m.icon}</span> {m.label}
      {!!counts[m.to] && <span className={styles.navCount} aria-label={`${counts[m.to]} waiting`}>{counts[m.to]}</span>}
    </NavLink>
  )

  const toggle = (key: AdminGroupKey) => {
    const next = open.includes(key) ? open.filter((k) => k !== key) : [...open, key]
    setOpen(next)
    saveOpen(next)
  }

  return (
    <nav aria-label="Admin" className={styles.nav}>
      {menu.filter((m) => !m.group).map(item)}

      {ADMIN_GROUPS.map((g) => {
        const items = menu.filter((m) => m.group === g.key)
        if (items.length === 0) return null

        const here = items.some((m) => isMenuItemOpen(m, pathname))
        const isOpen = here || open.includes(g.key)
        const waiting = items.reduce((sum, m) => sum + (counts[m.to] ?? 0), 0)
        const listId = `admin-menu-${g.key}`

        return (
          <div key={g.key} className={styles.navGroup}>
            <button type="button" className={styles.navGroupHead} aria-expanded={isOpen} aria-controls={listId}
                    disabled={here} title={here ? "The page you're on is in this section" : undefined}
                    onClick={() => toggle(g.key)}>
              <span>{g.label}</span>
              {!isOpen && waiting > 0 && (
                <span className={styles.navCount} aria-label={`${waiting} waiting`}>{waiting}</span>
              )}
              <span className={styles.navChevron} aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
            </button>
            <div id={listId} className={styles.navGroupItems} hidden={!isOpen}>
              {items.map(item)}
            </div>
          </div>
        )
      })}
    </nav>
  )
}
