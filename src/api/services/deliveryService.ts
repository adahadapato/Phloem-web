/**
 * Couriers (and sellers delivering their own orders): "My deliveries" and "Delivered" with a photo of where it was
 * left (/api/deliveries). Same as the app's DeliveryService.
 */
import type { ApiResult } from '../apiError'
import { get, post, upload } from '../client'
import type { CourierConcernRaisedDto, DeliveryJobDto } from '../contracts/dtos'
import type { CourierConcernKind, DeliveryKind, HandoverMethod } from '../contracts/enums'

/** GET /api/deliveries: still to deliver (oldest first), or done = delivered in the last 7 days. */
export const getMyDeliveries = (done: boolean, signal?: AbortSignal): Promise<ApiResult<DeliveryJobDto[]>> =>
  get<DeliveryJobDto[]>(`api/deliveries?done=${done}`, signal)

/** What the courier entered on "Delivered". */
export interface DeliveredForm {
  photo: File
  handover: HandoverMethod
  /** Who took it (required for a neighbour). */
  receivedBy?: string
  note?: string
  /** Door safety: the customer's 4-digit handover PIN (required in person). */
  handoverPin?: string
  /** Where the phone was (staff only, for disputes); left out when the courier didn't allow location. */
  location?: { latitude: number; longitude: number; accuracy: number } | null
}

/**
 * POST …/delivered (multipart): a food order (the shop is paid, the customer emailed) or a parcel (the sender is
 * emailed). The photo is shrunk and its location data removed on the server.
 */
export function markDelivered(kind: DeliveryKind, reference: string, form: DeliveredForm): Promise<ApiResult<void>> {
  const folder = kind === 'Parcel' ? 'parcels' : 'orders'
  const fields: Record<string, string> = { handover: form.handover }
  if (form.receivedBy?.trim()) fields.receivedBy = form.receivedBy.trim()
  if (form.note?.trim()) fields.note = form.note.trim()
  if (form.handoverPin?.trim()) fields.handoverPin = form.handoverPin.trim()
  if (form.location) {
    fields.latitude = String(form.location.latitude)
    fields.longitude = String(form.location.longitude)
    fields.accuracy = String(Math.round(form.location.accuracy))
  }
  return upload<void>('POST', `api/deliveries/${folder}/${encodeURIComponent(reference)}/delivered`, 'photo',
                      form.photo, fields)
}

/**
 * Door safety: "This isn't my courier" for your own order or parcel while it's on its way. Phloem staff are alerted
 * at once; the answer says what to do (don't open the door; the emergency number).
 */
export const raiseCourierConcern = (kind: CourierConcernKind, reference: string, note?: string) =>
  post<CourierConcernRaisedDto>('api/couriers/concerns', { kind, reference, note: note?.trim() || null })

/** The phone's location for the proof of delivery, or null (not allowed, not available, or slower than 8 seconds). */
export function currentLocation(): Promise<{ latitude: number; longitude: number; accuracy: number } | null> {
  if (!('geolocation' in navigator)) return Promise.resolve(null)
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 })
  })
}
