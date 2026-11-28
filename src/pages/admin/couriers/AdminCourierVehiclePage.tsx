import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { unwrap } from '../../../api/apiError'
import type { CourierVehicleDetailsDto } from '../../../api/contracts/dtos'
import { approveCourierVehicle, getCourierVehicle, rejectCourierVehicle } from '../../../api/services/courierService'
import { Button } from '../../../components/ui/Button'
import { CountryFlag } from '../../../components/ui/CountryFlag'
import { dateTimeText } from '../../../components/ui/labels'
import { StatusBanner } from '../../../components/ui/StatusBanner'
import { useCountry } from '../../../state/CountryContext'
import mod from '../moderation/Moderation.module.css'
import styles from './Couriers.module.css'
import { FindingChip, VehicleDetails } from './courierParts'
import { vehicleStatusText } from './courierText'

const NOTE_MAX = 500   // CourierVehicle.ReasonMaxLength

/**
 * One courier's vehicle details (/admin/couriers/vehicles/:id): the two photos, what the courier typed against what
 * the AI saw, anything that didn't fit, and approve / not approved. Opening it is recorded in the audit log.
 */
export default function AdminCourierVehiclePage() {
  const { id = '' } = useParams()
  const details = useQuery({
    queryKey: ['admin', 'couriers', 'vehicle', id],
    queryFn: async ({ signal }) => unwrap(await getCourierVehicle(id, signal)),
    refetchOnWindowFocus: false,   // each open is audited
  })

  return (
    <>
      <Link to="/admin/couriers?show=vehicles" className={styles.back}>‹ Vehicle changes</Link>
      {details.isError && <StatusBanner isError message="We couldn't load these vehicle details (they may be in another country)." />}
      {details.isPending && <p className="muted" aria-busy="true">Loading…</p>}
      {details.data && <Vehicle v={details.data} />}
    </>
  )
}

function Vehicle({ v }: { v: CourierVehicleDetailsDto }) {
  const { countries } = useCountry()
  const queryClient = useQueryClient()
  const country = countries.find((c) => c.country === v.summary.country)
  const [rejecting, setRejecting] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const decide = async (approve: boolean) => {
    setBusy(approve ? 'approve' : 'reject'); setError(null)
    const result = approve ? await approveCourierVehicle(v.summary.id) : await rejectCourierVehicle(v.summary.id, note.trim())
    setBusy(null)
    if (!result.ok) { setError(result.error.displayMessage); return }
    setDone(approve ? 'Vehicle approved.' : 'The courier has been told what to fix.')
    await queryClient.invalidateQueries({ queryKey: ['admin', 'couriers'] })
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <header className={mod.header}>
        <span className={mod.eyebrow}>{vehicleStatusText[v.summary.status]}</span>
        <h1>{v.summary.courierName}: {v.summary.mobilityName}</h1>
        <div className={mod.meta}>
          {country && <span><CountryFlag country={country} /> {country.name}</span>}
          <span>sent {dateTimeText(v.summary.submittedAtUtc)}</span>
          {v.decidedByName && v.decidedAtUtc && <span>decided by {v.decidedByName}, {dateTimeText(v.decidedAtUtc)}</span>}
        </div>
      </header>

      <section className={styles.section} aria-label="Vehicle">
        <h2>The AI check <FindingChip finding={v.summary.finding} text={v.summary.findingText} /></h2>
        <VehicleDetails vehicle={v} />
        {v.staffNote && <p className="muted" style={{ margin: 0 }}>Note: {v.staffNote}</p>}
      </section>

      {done && <p className={styles.allGood} role="status">✅ {done}</p>}
      {!done && v.summary.status === 'WaitingForStaff' && (
        <section className={styles.section} aria-label="Decision">
          <h2>Your decision</h2>
          {error && <p className={`${mod.message} ${mod.no}`} role="alert">{error}</p>}
          {!rejecting ? (
            <div className={mod.actions}>
              <Button variant="primary" busy={busy === 'approve'} busyText="Approving…" disabled={!!busy}
                      onClick={() => void decide(true)}>✓ Approve the vehicle</Button>
              <Button variant="outline" disabled={!!busy} onClick={() => setRejecting(true)}>Not approved…</Button>
            </div>
          ) : (
            <div className={mod.reject}>
              <label htmlFor="vehicle-note"><strong>Why? The courier sees this in the app.</strong></label>
              <textarea id="vehicle-note" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. The number plate isn't visible. Please take the front photo again." />
              <div className={mod.actions}>
                <Button variant="cta" busy={busy === 'reject'} busyText="Saving…" disabled={!note.trim() || !!busy}
                        onClick={() => void decide(false)}>Send: not approved</Button>
                <Button variant="outline" disabled={!!busy} onClick={() => setRejecting(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
