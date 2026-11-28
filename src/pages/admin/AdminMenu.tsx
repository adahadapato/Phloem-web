import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { useSession } from '../../state/SessionContext'
import styles from './Admin.module.css'
import { ADMIN_GROUPS, type AdminGroupKey, type AdminMenuItem, isMenuItemOpen, menuTarget } from './adminAccess'

/**
 * The admin menu, in sections (Marketplace, Orders & deliveries, People, Website & AI, Checks & records) that open
 * like an accordion: ONE section at a time. Opening a section closes the one that was open. Going to a page opens its
 * section. A closed section shows how many things wait inside it. Only the pages your permissions allow are listed;
 * a section with none is hidden. On phones the menu is one row of chips, without sections.
 */
export function AdminMenu({ menu, counts }: { menu: AdminMenuItem[]; counts: Record<string, number> }) {
  const { hasPermission } = useSession()
  const { pathname } = useLocation()

  // The section of the page you're on (null on Overview)
  const hereKey = menu.find((m) => m.group && isMenuItemOpen(m, pathname))?.group ?? null
  const [open, setOpen] = useState<AdminGroupKey | null>(hereKey)

  // A new page opens its own section (and so closes the others)
  const [seenPath, setSeenPath] = useState(pathname)
  if (seenPath !== pathname) {
    setSeenPath(pathname)
    setOpen(hereKey)
  }

  const link = ({ isActive }: { isActive: boolean }) => (isActive ? `${styles.navLink} ${styles.navOn}` : styles.navLink)
  const item = (m: AdminMenuItem) => (
    <NavLink key={m.to} to={menuTarget(m, hasPermission)} end={m.end} className={link}>
      <span aria-hidden="true">{m.icon}</span> {m.label}
      {!!counts[m.to] && <span className={styles.navCount} aria-label={`${counts[m.to]} waiting`}>{counts[m.to]}</span>}
    </NavLink>
  )

  return (
    <nav aria-label="Admin" className={styles.nav}>
      {menu.filter((m) => !m.group).map(item)}

      {ADMIN_GROUPS.map((g) => {
        const items = menu.filter((m) => m.group === g.key)
        if (items.length === 0) return null

        const isOpen = open === g.key
        const waiting = items.reduce((sum, m) => sum + (counts[m.to] ?? 0), 0)
        const listId = `admin-menu-${g.key}`

        return (
          <div key={g.key} className={styles.navGroup}>
            <button type="button" className={styles.navGroupHead} aria-expanded={isOpen} aria-controls={listId}
                    onClick={() => setOpen(isOpen ? null : g.key)}>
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
