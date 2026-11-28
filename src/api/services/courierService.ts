/**
 * Admin → Couriers: the API's /api/admin/couriers (permission couriers.manage, your countries).
 * Registrations (person, ID documents, vehicle + AI photo check) and vehicle details; approve or reject with a reason.
 * Approving a registration gives the person the Courier role.
 */
import type { ApiResult } from '../apiError'
import { withQuery } from '../apiQuery'
import { get, post } from '../client'
import type {
  CourierConcernDto, CourierRegistrationDetailsDto, CourierRegistrationSummaryDto, CourierVehicleDetailsDto, CourierVehicleSummaryDto,
  PagedResult,
} from '../contracts/dtos'
import type { CourierDocumentType, CourierRegistrationStatus, VehicleCheckStatus } from '../contracts/enums'

const registrations = 'api/admin/couriers/registrations'
const vehicles = 'api/admin/couriers/vehicles'

// ───────────────────────────── Registrations ─────────────────────────────

/** Registrations with a status (waiting by default, oldest first). */
export const getCourierRegistrations = (status: CourierRegistrationStatus | undefined, page: number, pageSize: number,
                                        signal?: AbortSignal): Promise<ApiResult<PagedResult<CourierRegistrationSummaryDto>>> =>
  get<PagedResult<CourierRegistrationSummaryDto>>(withQuery(registrations, { status, page, pageSize }), signal)

/** How many registrations wait (the number in the menu). */
export const getCourierRegistrationCount = (signal?: AbortSignal): Promise<ApiResult<number>> =>
  get<number>(`${registrations}/count`, signal)

/** One registration (opening it is recorded in the audit log). */
export const getCourierRegistration = (id: string, signal?: AbortSignal): Promise<ApiResult<CourierRegistrationDetailsDto>> =>
  get<CourierRegistrationDetailsDto>(`${registrations}/${encodeURIComponent(id)}`, signal)

/** Approve: the person becomes a courier; their waiting vehicle is approved too. */
export const approveCourierRegistration = (id: string, note?: string) =>
  post(`${registrations}/${encodeURIComponent(id)}/approve`, { note: note || null })

/** Reject with a reason the person sees, marking what to give again. */
export const rejectCourierRegistration = (id: string, note: string, redoDocuments: CourierDocumentType[],
                                          redoVehicle: boolean) =>
  post(`${registrations}/${encodeURIComponent(id)}/reject`, { note, redoDocuments, redoVehicle })

// ───────────────────────────── Vehicles ─────────────────────────────

/** Vehicle details with a status (waiting by default, oldest first). */
export const getCourierVehicles = (status: VehicleCheckStatus | undefined, page: number, pageSize: number,
                                   signal?: AbortSignal): Promise<ApiResult<PagedResult<CourierVehicleSummaryDto>>> =>
  get<PagedResult<CourierVehicleSummaryDto>>(withQuery(vehicles, { status, page, pageSize }), signal)

/** How many vehicle details wait. */
export const getCourierVehicleCount = (signal?: AbortSignal): Promise<ApiResult<number>> =>
  get<number>(`${vehicles}/count`, signal)

/** One vehicle with photos and the AI check (opening it is recorded in the audit log). */
export const getCourierVehicle = (id: string, signal?: AbortSignal): Promise<ApiResult<CourierVehicleDetailsDto>> =>
  get<CourierVehicleDetailsDto>(`${vehicles}/${encodeURIComponent(id)}`, signal)

/** Approve a vehicle (e.g. an approved courier's new vehicle). */
export const approveCourierVehicle = (id: string, note?: string) =>
  post(`${vehicles}/${encodeURIComponent(id)}/approve`, { note: note || null })

/** Reject a vehicle with a reason the courier sees. */
export const rejectCourierVehicle = (id: string, note: string) =>
  post(`${vehicles}/${encodeURIComponent(id)}/reject`, { note })

// ───────────────────────────── "This isn't my courier" alerts ─────────────────────────────

const concerns = 'api/admin/couriers/concerns'

/** Alerts: open ones oldest first, or closed ones. */
export const getCourierConcerns = (closed: boolean, page: number, pageSize: number,
                                   signal?: AbortSignal): Promise<ApiResult<PagedResult<CourierConcernDto>>> =>
  get<PagedResult<CourierConcernDto>>(withQuery(concerns, { closed, page, pageSize }), signal)

/** How many alerts are open. */
export const getCourierConcernCount = (signal?: AbortSignal): Promise<ApiResult<number>> =>
  get<number>(`${concerns}/count`, signal)

/** Dealt with (what you found / did). */
export const closeCourierConcern = (id: string, note: string) =>
  post(`${concerns}/${encodeURIComponent(id)}/close`, { note: note || null })
