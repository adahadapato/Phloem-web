/**
 * Admin → the API's admin endpoints (Admin role only). Same calls as the app's AdminService.
 * Shops (lists, one shop, documents, approve / reject, ✓ badge, block), users (suspend, roles), dish names (suggestions,
 * price ranges) and the Overview's counts.
 */
import type { ApiResult } from '../apiError'
import { withQuery } from '../apiQuery'
import { del, get, post, put, upload } from '../client'
import type { ParcelBoxInputDto } from '../contracts/commands'
import type {
  AdminDishCatalogDto, AdminDishSuggestionDto, AdminOrderDetailsDto, AdminOrderSummaryDto, AdminShopDetailsDto, AdminShopDto, AdminShopStatsDto, AdminUserDto,
  AdminShipmentRouteDto, CommissionDto, ContactInboxDto, CourierOptionDto, DeliveryPricingDto, PagedResult,
  ParcelItemRuleDto,
  ShipmentDetailsDto, StaffShipmentSummaryDto, TermsAcceptanceStatsDto, UserSuspendedDto,
} from '../contracts/dtos'
import type {
  ContactMessageStatus, Country, DeliverySpeed, DeliveryWindow, OrderStatus, ParcelHandOver, ParcelItemRuleKind, ShipmentStatus,
  VendorStatus,
} from '../contracts/enums'

const shops = 'api/admin/shops'
const shop = (id: string) => `${shops}/${encodeURIComponent(id)}`

// ───────────────────────────── Overview ─────────────────────────────

/** GET /api/admin/shops/stats: how many shops in each status. */
export const getShopStats = (signal?: AbortSignal): Promise<ApiResult<AdminShopStatsDto>> =>
  get<AdminShopStatsDto>(`${shops}/stats`, signal)

/** How many people have signed up (one tiny page of Admin → Users, for its total). */
export const getUserCount = (signal?: AbortSignal): Promise<ApiResult<PagedResult<unknown>>> =>
  get<PagedResult<unknown>>(withQuery('api/admin/users', { page: 1, pageSize: 1 }), signal)

/** Dish names sellers suggested that wait for a decision, oldest first. */
export const getDishSuggestions = (signal?: AbortSignal): Promise<ApiResult<AdminDishSuggestionDto[]>> =>
  get<AdminDishSuggestionDto[]>('api/admin/dish-catalog/suggestions', signal)

/** How many parcels are in one status (e.g. Booked = still to be received at the hub). */
export const getShipmentCount = (status: ShipmentStatus, signal?: AbortSignal):
  Promise<ApiResult<PagedResult<unknown>>> =>
  get<PagedResult<unknown>>(withQuery('api/staff/shipments', { status, page: 1, pageSize: 1 }), signal)

// ───────────────────────────── Shops ─────────────────────────────

/** GET /api/admin/shops/pending: waiting for approval, oldest first. */
export const getPendingShops = (signal?: AbortSignal): Promise<ApiResult<AdminShopDto[]>> =>
  get<AdminShopDto[]>(`${shops}/pending`, signal)

/** GET /api/admin/shops: every shop, filtered by status / country / name; one page. */
export const getShops = (filter: { status?: VendorStatus; country?: Country; search?: string; page: number; pageSize: number },
                         signal?: AbortSignal): Promise<ApiResult<PagedResult<AdminShopDto>>> =>
  get<PagedResult<AdminShopDto>>(withQuery(shops, { ...filter, search: filter.search?.trim() }), signal)

/** GET /api/admin/shops/{id}: one shop with its documents. */
export const getShop = (id: string, signal?: AbortSignal): Promise<ApiResult<AdminShopDetailsDto>> =>
  get<AdminShopDetailsDto>(shop(id), signal)

/** A 10-minute link to open a private document. */
export const getDocumentLink = (shopId: string, documentId: string): Promise<ApiResult<string>> =>
  get<string>(`${shop(shopId)}/documents/${encodeURIComponent(documentId)}/link`)

/** Approve: the shop goes live and its owner becomes a Seller. */
export const approveShop = (id: string) => post(`${shop(id)}/approve`)

/** Reject with a reason the seller sees (only while waiting for approval). */
export const rejectShop = (id: string, reason: string) => post(`${shop(id)}/reject`, { reason })

/** Accept or reject one document (a reason is needed to reject). */
export const reviewDocument = (shopId: string, documentId: string, accept: boolean, reason?: string) =>
  post(`${shop(shopId)}/documents/${encodeURIComponent(documentId)}/review`, { accept, reason: reason ?? null })

/** Give or take the ✓ badge (giving it needs the required documents accepted). */
export const setShopVerified = (id: string, verified: boolean) => put(`${shop(id)}/verified`, { verified })

/** Block (hidden; the owner loses the Seller role) or unblock. */
export const setShopBlocked = (id: string, blocked: boolean) => put(`${shop(id)}/blocked`, { blocked })

// ───────────────────────────── Users ─────────────────────────────

const users = 'api/admin/users'
const user = (id: string) => `${users}/${encodeURIComponent(id)}`

/** GET /api/admin/users: everyone, newest first; a name search, or only suspended people; one page. */
export const getUsers = (filter: { search?: string; suspendedOnly: boolean; page: number; pageSize: number },
                         signal?: AbortSignal): Promise<ApiResult<PagedResult<AdminUserDto>>> =>
  get<PagedResult<AdminUserDto>>(withQuery(users, { ...filter, search: filter.search?.trim() }), signal)

/** Suspend until a date (UTC) or until further notice (null): signed out, shop hidden, emailed the reason. */
export const suspendUser = (id: string, reason: string, untilUtc: string | null): Promise<ApiResult<UserSuspendedDto>> =>
  post<UserSuspendedDto>(`${user(id)}/suspend`, { reason, untilUtc })

/** Lift a suspension. */
export const reinstateUser = (id: string) => post(`${user(id)}/reinstate`)

/** Give a role (Admin, CatalogManager, ShipmentManager, SupportAgent). */
export const grantRole = (id: string, role: string) => put(`${user(id)}/roles/${encodeURIComponent(role)}`)

/** Take a role away (they're signed out everywhere). Your own Admin role and the last admin's are refused. */
export const removeRole = (id: string, role: string) => del(`${user(id)}/roles/${encodeURIComponent(role)}`)

// ───────────────────────────── Dish names ─────────────────────────────

const dishNames = 'api/admin/dish-catalog'

/** Every approved dish name with its price range in each country. */
export const getDishNames = (signal?: AbortSignal): Promise<ApiResult<AdminDishCatalogDto[]>> =>
  get<AdminDishCatalogDto[]>(dishNames, signal)

/** Approve a suggested name (sellers can use it once it has a price range in their country). */
export const approveDishName = (id: string) => post(`${dishNames}/${encodeURIComponent(id)}/approve`)

/** Reject a suggested name. */
export const rejectDishName = (id: string) => post(`${dishNames}/${encodeURIComponent(id)}/reject`)

/** Set a name's price range in one country; returns how many dishes now need a new price (their sellers are emailed). */
export const setPriceRange = (id: string, country: Country, minPrice: number, maxPrice: number): Promise<ApiResult<number>> =>
  put<number>(`${dishNames}/${encodeURIComponent(id)}/price-ranges/${country}`, { minPrice, maxPrice })

/** Sets how a dish name sounds ("WAH-chay") and its other spellings (max 10), which search also matches. */
export const setDishPronunciation = (id: string, pronunciationGuide: string | null, aliases: string[]) =>
  put(`${dishNames}/${encodeURIComponent(id)}/pronunciation`, { pronunciationGuide, aliases })

/** Uploads the dish name said properly (m4a, mp3 or wav, max 2 MB); returns its link. Replaces any earlier one. */
export const uploadDishPronunciation = (id: string, file: File) =>
  upload<string>('POST', `${dishNames}/${encodeURIComponent(id)}/pronunciation/audio`, 'file', file)

/** Removes the dish name's recording. */
export const removeDishPronunciation = (id: string) =>
  del(`${dishNames}/${encodeURIComponent(id)}/pronunciation/audio`)

// ───────────────────────────── Pricing ─────────────────────────────

/** Phloem's commission in every country. */
export const getCommissions = (signal?: AbortSignal): Promise<ApiResult<CommissionDto[]>> =>
  get<CommissionDto[]>('api/admin/commissions', signal)

/** Set a country's commission (0–50 %); only orders delivered from now on use it. */
export const setCommission = (country: Country, ratePercent: number) =>
  put(`api/admin/commissions/${country}`, { ratePercent })

/** Every country's shop delivery-fee range and delivery times (countries not set up yet aren't listed). */
export const getDeliveryPricing = (signal?: AbortSignal): Promise<ApiResult<DeliveryPricingDto[]>> =>
  get<DeliveryPricingDto[]>('api/admin/delivery-pricing', signal)

/** Set a country's shop fee range; returns how many shops had their fee moved into it (they're emailed). */
export const setShopFeeRange = (country: Country, minShopFee: number, maxShopFee: number): Promise<ApiResult<number>> =>
  put<number>(`api/admin/delivery-pricing/${country}`, { minShopFee, maxShopFee })

/** Offer a delivery time in a country, or change what it adds (0 = free). */
export const setWindowCharge = (country: Country, window: DeliveryWindow, extraCharge: number) =>
  put(`api/admin/delivery-pricing/${country}/windows/${window}`, { extraCharge })

/** Stop offering a delivery time in a country. */
export const removeWindow = (country: Country, window: DeliveryWindow) =>
  del(`api/admin/delivery-pricing/${country}/windows/${window}`)

// ───────────────────────────── Shipping: routes ─────────────────────────────

const routes = 'api/admin/shipment-routes'
const route = (from: Country, to: Country) => `${routes}/${from}/${to}`

/** Every route, on or off, with its rates. */
export const getRoutes = (signal?: AbortSignal): Promise<ApiResult<AdminShipmentRouteDto[]>> =>
  get<AdminShipmentRouteDto[]>(routes, signal)

/** A new route (it starts switched off: add rates, then switch it on). */
export const createRoute = (fromCountry: Country, toCountry: Country, dropOffAddress: string, dropOffHours: string) =>
  post(routes, { fromCountry, toCountry, dropOffAddress, dropOffHours })

/** Where and when parcels are dropped off for a route. */
export const setDropOff = (from: Country, to: Country, dropOffAddress: string, dropOffHours: string) =>
  put(`${route(from, to)}/drop-off`, { dropOffAddress, dropOffHours })

/** Switch a route on (needs at least one rate) or off. */
export const setRouteActive = (from: Country, to: Country, isActive: boolean) =>
  put(`${route(from, to)}/active`, { isActive })

/** One speed's price and transit time (applies to parcels weighed from now on). */
export const setRate = (from: Country, to: Country, speed: DeliverySpeed,
                        rate: { baseCharge: number; pricePerKg: number; minTransitDays: number; maxTransitDays: number }) =>
  put(`${route(from, to)}/rates/${speed}`, rate)

/** Stop offering a speed on a route. */
export const removeRate = (from: Country, to: Country, speed: DeliverySpeed) => del(`${route(from, to)}/rates/${speed}`)

/** Size divisor, fragile charge, home pickup (null = off) and the destination collection hub (blank = off). */
export const setParcelOptions = (from: Country, to: Country,
                                 options: { volumeDivisor: number; fragileCharge: number; homePickupCharge: number | null;
                                            collectionHubAddress: string | null; collectionHubHours: string | null }) =>
  put(`${route(from, to)}/parcel-options`, options)

/** The door delivery charge for one zone of the destination country (the route's currency). */
export const setZoneCharge = (from: Country, to: Country, zoneId: string, doorDeliveryCharge: number) =>
  put(`${route(from, to)}/zones/${encodeURIComponent(zoneId)}`, { doorDeliveryCharge })

/** Remove a zone's door delivery charge (door delivery there then costs nothing extra). */
export const removeZoneCharge = (from: Country, to: Country, zoneId: string) =>
  del(`${route(from, to)}/zones/${encodeURIComponent(zoneId)}`)

// ───────────────────────────── Shipping: parcels at the hub ─────────────────────────────

const staff = 'api/staff/shipments'
const parcel = (n: string) => `${staff}/${encodeURIComponent(n)}`

/** Every parcel, newest first, by status and / or route; one page. */
export const getParcels = (filter: { status?: ShipmentStatus; fromCountry?: Country; toCountry?: Country;
                                     handOver?: ParcelHandOver; page: number; pageSize: number },
                           signal?: AbortSignal): Promise<ApiResult<PagedResult<StaffShipmentSummaryDto>>> =>
  get<PagedResult<StaffShipmentSummaryDto>>(withQuery(staff, filter), signal)

/** One parcel with its full timeline (and staff notes). */
export const getParcel = (trackingNumber: string, signal?: AbortSignal): Promise<ApiResult<ShipmentDetailsDto>> =>
  get<ShipmentDetailsDto>(parcel(trackingNumber), signal)

/**
 * Received at the hub, every box weighed AND measured: sets the final price (returned); the sender is emailed to pay.
 */
export const receiveParcel = (trackingNumber: string, boxes: ParcelBoxInputDto[]): Promise<ApiResult<number>> =>
  post<number>(`${parcel(trackingNumber)}/receive`, { boxes })

/** The next step: InTransit or ArrivedInDestination (optional note for the timeline). */
export const moveParcel = (trackingNumber: string, newStatus: ShipmentStatus, note: string | null) =>
  post(`${parcel(trackingNumber)}/progress`, { newStatus, note })

/** Out for delivery: give an arrived parcel to a courier in the destination country (they're emailed). */
export const sendOutParcel = (trackingNumber: string, courierId: string, note: string | null) =>
  post(`${parcel(trackingNumber)}/out-for-delivery`, { courierId, note })

/** Give a parcel that's out for delivery to another courier. */
export const changeParcelCourier = (trackingNumber: string, courierId: string) =>
  put(`${parcel(trackingNumber)}/courier`, { courierId })

/** The couriers who deliver in a country, by name. */
export const getCouriers = (country: Country, signal?: AbortSignal): Promise<ApiResult<CourierOptionDto[]>> =>
  get<CourierOptionDto[]>(withQuery('api/staff/couriers', { country }), signal)

// ───────────────────────────── Orders (read-only) ─────────────────────────────

const adminOrders = 'api/admin/orders'

/** What Admin → Orders can be narrowed down by. Everything is optional. */
export interface AdminOrderSearch {
  country?: Country
  shopId?: string
  status?: OrderStatus
  /** Placed on or after this day ("yyyy-MM-dd", UTC). */
  from?: string
  /** Placed on or before this day ("yyyy-MM-dd", UTC; the whole day counts). */
  to?: string
  /** Order number, shop name or customer name. */
  search?: string
  page: number
  pageSize: number
}

/** Orders in the person's countries, newest first; one page. */
export const getAdminOrders = (filter: AdminOrderSearch, signal?: AbortSignal):
  Promise<ApiResult<PagedResult<AdminOrderSummaryDto>>> =>
  get<PagedResult<AdminOrderSummaryDto>>(withQuery(adminOrders, { ...filter }), signal)

/** One order with its timeline (full names). Every open is written to the audit log. */
export const getAdminOrder = (orderNumber: string, signal?: AbortSignal): Promise<ApiResult<AdminOrderDetailsDto>> =>
  get<AdminOrderDetailsDto>(`${adminOrders}/${encodeURIComponent(orderNumber)}`, signal)

// ───────────────────────────── Shipping: what can be sent ─────────────────────────────

const rules = 'api/admin/parcel-rules'

/** The list, in display order. */
export const getParcelRules = (signal?: AbortSignal): Promise<ApiResult<ParcelItemRuleDto[]>> =>
  get<ParcelItemRuleDto[]>('api/parcel-rules', signal)

/** Add a line at the end. */
export const addParcelRule = (kind: ParcelItemRuleKind, name: string, detail: string | null): Promise<ApiResult<string>> =>
  post<string>(rules, { kind, name, detail })

/** Change a line. */
export const updateParcelRule = (id: string, kind: ParcelItemRuleKind, name: string, detail: string | null) =>
  put(`${rules}/${encodeURIComponent(id)}`, { kind, name, detail })

/** Remove a line. */
export const deleteParcelRule = (id: string) => del(`${rules}/${encodeURIComponent(id)}`)

/** Put the list in a new order (every line's id, first to last). */
export const reorderParcelRules = (ids: string[]) => put(`${rules}/order`, { ids })

// ───────────────────────────── Contact messages (admins and support agents) ─────────────────────────────

const inbox = 'api/admin/contact-messages'

/** The Contact us inbox, newest first; optionally one status; with counts per status. */
export const getContactMessages = (filter: { status?: ContactMessageStatus; page?: number; pageSize?: number },
                                   signal?: AbortSignal): Promise<ApiResult<ContactInboxDto>> =>
  get<ContactInboxDto>(withQuery(inbox, { ...filter }), signal)

/** Mark a message Replied, Closed or back to New, with an optional note for colleagues. */
export const setContactMessageStatus = (id: string, status: ContactMessageStatus, note: string | null) =>
  put(`${inbox}/${encodeURIComponent(id)}/status`, { status, note })

// ───────────────────────────── Terms acceptance ─────────────────────────────

/** How many people have accepted the current Terms version, out of everyone. */
export const getTermsAcceptanceStats = (signal?: AbortSignal): Promise<ApiResult<TermsAcceptanceStatsDto>> =>
  get<TermsAcceptanceStatsDto>('api/admin/legal/acceptance', signal)
