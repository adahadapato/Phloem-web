/** Words for courier statuses on the Admin → Couriers pages. */
import type { CourierRegistrationStatus, VehicleCheckStatus } from '../../../api/contracts/enums'

/** Registration status in words. */
export const registrationStatusText: Record<CourierRegistrationStatus, string> = {
  Draft: 'Not sent yet',
  WaitingForStaff: 'Waiting for a decision',
  Approved: 'Approved courier',
  Rejected: 'Not approved (can send again)',
}

/** Vehicle status in words. */
export const vehicleStatusText: Record<VehicleCheckStatus, string> = {
  WaitingForStaff: 'Waiting for a decision',
  Approved: 'Approved',
  Rejected: 'Not approved',
  Replaced: 'Replaced by newer details',
}
