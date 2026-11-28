/**
 * Which staff permission opens which admin page. Shared by the admin menu and the admin layout's page check.
 *
 * The backend decides who holds which permission; this only decides what is SHOWN. The API checks every call.
 */
import { Permissions } from '../../api/contracts/permissions'

/** The menu's sections, in order (Overview sits above them on its own). */
export const ADMIN_GROUPS = [
  { key: 'market', label: 'Marketplace' },
  { key: 'deliveries', label: 'Orders & deliveries' },
  { key: 'people', label: 'People' },
  { key: 'content', label: 'Website & AI' },
  { key: 'control', label: 'Checks & records' },
] as const

/** A section of the admin menu. */
export type AdminGroupKey = (typeof ADMIN_GROUPS)[number]['key']

/** One item in the admin menu; `permission` = any of these opens it. */
export interface AdminMenuItem {
  to: string
  label: string
  icon: string
  end?: boolean
  permission: readonly string[]
  /** Its section; none = above the sections (Overview). */
  group?: AdminGroupKey
}

/** The Overview shows shops, people, dish names and parcels: open to anyone who works on one of those. */
const OVERVIEW = [Permissions.ShopsManage, Permissions.UsersManage, Permissions.CatalogManage,
  Permissions.ParcelsManage] as const

/** Approvals: anyone who can propose or decide a change that needs a second person. */
export const APPROVALS = [Permissions.LegalPublish, Permissions.ShopsManage] as const

/** The admin menu, in order (grouped into sections on the page). */
export const ADMIN_MENU: AdminMenuItem[] = [
  { to: '/admin', label: 'Overview', icon: '◎', end: true, permission: OVERVIEW },

  { group: 'market', to: '/admin/shops', label: 'Shops', icon: '🏪', permission: [Permissions.ShopsManage] },
  { group: 'market', to: '/admin/dishes', label: 'Dish names', icon: '🍲', permission: [Permissions.CatalogManage] },
  { group: 'market', to: '/admin/pricing', label: 'Pricing', icon: '💷', permission: [Permissions.PricingManage, Permissions.Commission] },
  { group: 'market', to: '/admin/moderation', label: 'Moderation', icon: '🛡️', permission: [Permissions.ShopsManage] },
  { group: 'market', to: '/admin/reviews', label: 'Reviews', icon: '⭐', permission: [Permissions.ShopsManage] },

  { group: 'deliveries', to: '/admin/orders', label: 'Orders', icon: '🧺', permission: [Permissions.OrdersView] },
  { group: 'deliveries', to: '/admin/chats', label: 'Order chats', icon: '💬', permission: [Permissions.ChatsRead] },
  { group: 'deliveries', to: '/admin/couriers', label: 'Couriers', icon: '🛵', permission: [Permissions.CouriersManage] },
  { group: 'deliveries', to: '/admin/shipping', label: 'Shipping', icon: '📦', permission: [Permissions.ParcelsManage, Permissions.ParcelsSettings] },

  { group: 'people', to: '/admin/users', label: 'Users', icon: '👥', permission: [Permissions.UsersManage] },
  { group: 'people', to: '/admin/staff', label: 'Staff', icon: '🪪', permission: [Permissions.StaffManage] },
  { group: 'people', to: '/admin/messages', label: 'Contact messages', icon: '✉', permission: [Permissions.ContactRead] },

  { group: 'content', to: '/admin/texts', label: 'Terms & Help', icon: '📄', permission: [Permissions.LegalPublish] },
  { group: 'content', to: '/admin/seo', label: 'Smart SEO', icon: '🔎', permission: [Permissions.Seo] },
  { group: 'content', to: '/admin/ai', label: 'AI Prompts', icon: '✨', permission: [Permissions.AiPrompts] },

  // Two-person approval: whoever can publish Terms or block shops proposes; owners and Country managers decide
  { group: 'control', to: '/admin/approvals', label: 'Approvals', icon: '✅', permission: APPROVALS },
  { group: 'control', to: '/admin/audit', label: 'Audit log', icon: '🧾', permission: [Permissions.AuditView] },
]

/** Is this menu item's page (or a page inside it) the one open? */
export function isMenuItemOpen(item: AdminMenuItem, pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/'
  return item.end ? path === item.to : path === item.to || path.startsWith(`${item.to}/`)
}

/** Pages inside an area that need something narrower than the area itself. */
const SUB_PAGES: { path: string; exact?: boolean; permission: readonly string[] }[] = [
  { path: '/admin/shipping', exact: true, permission: [Permissions.ParcelsSettings] },   // Routes & prices
  { path: '/admin/shipping/rules', permission: [Permissions.ParcelsSettings] },
  { path: '/admin/shipping/zones', permission: [Permissions.ParcelsSettings] },
  { path: '/admin/shipping/parcels', permission: [Permissions.ParcelsManage] },
]

/**
 * The permissions that open a page (any of them), or null for a page the admin area doesn't know.
 * @param pathname The address, e.g. "/admin/shipping/parcels/PHS-261102-000123".
 */
export function pagePermission(pathname: string): readonly string[] | null {
  const path = pathname.replace(/\/+$/, '') || '/'
  const sub = SUB_PAGES.find((p) => (p.exact ? path === p.path : path === p.path || path.startsWith(`${p.path}/`)))
  if (sub) return sub.permission

  // The longest menu address the page starts with
  const item = [...ADMIN_MENU]
    .sort((a, b) => b.to.length - a.to.length)
    .find((m) => (m.end ? path === m.to : path === m.to || path.startsWith(`${m.to}/`)))
  return item?.permission ?? null
}

/**
 * Where a menu item should lead for this person: Shipping opens on Parcels for someone who can't change routes.
 * @param item The menu item.
 * @param hasPermission The session's permission check.
 */
export function menuTarget(item: AdminMenuItem, hasPermission: (p: string | readonly string[]) => boolean): string {
  if (item.to === '/admin/shipping' && !hasPermission(Permissions.ParcelsSettings)) return '/admin/shipping/parcels'
  return item.to
}
